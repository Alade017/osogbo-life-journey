-- Transaction PIN for money leaving the bank (transfers and withdrawals).
-- The PIN is stored only as a salted bcrypt hash. Wrong attempts are counted and the PIN
-- locks for 15 minutes after 3 wrong tries. Failures return a result instead of raising,
-- so the attempt count is kept.

create table if not exists public.bank_pins (
  character_id uuid primary key references public.characters(id) on delete cascade,
  pin_hash text not null,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.bank_pins enable row level security;
revoke all on public.bank_pins from public, anon, authenticated;

-- Returns null when the PIN is correct, otherwise a player-facing error message.
create or replace function public._check_bank_pin(p_char uuid, p_pin text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_ public.bank_pins%rowtype;
begin
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then return 'Enter your 4-digit transaction PIN'; end if;
  select * into row_ from public.bank_pins where character_id = p_char for update;
  if not found then return 'Set a transaction PIN first'; end if;
  if row_.locked_until is not null and row_.locked_until > now() then
    return 'Transaction PIN is locked. Try again after ' ||
      to_char(row_.locked_until at time zone 'Africa/Lagos', 'HH24:MI') || ' (Lagos time)';
  end if;
  if extensions.crypt(p_pin, row_.pin_hash) <> row_.pin_hash then
    if row_.failed_attempts + 1 >= 3 then
      update public.bank_pins set failed_attempts = 0, locked_until = now() + interval '15 minutes',
        updated_at = now() where character_id = p_char;
      return 'Wrong PIN. Transaction PIN is locked for 15 minutes';
    end if;
    update public.bank_pins set failed_attempts = row_.failed_attempts + 1, updated_at = now()
      where character_id = p_char;
    return 'Wrong transaction PIN. ' || (3 - row_.failed_attempts - 1) || ' tries left';
  end if;
  update public.bank_pins set failed_attempts = 0, locked_until = null, updated_at = now()
    where character_id = p_char and (failed_attempts <> 0 or locked_until is not null);
  return null;
end;
$$;

create or replace function public.bank_pin_status()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid := public._my_character_id();
  row_ public.bank_pins%rowtype;
begin
  if auth.uid() is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  select * into row_ from public.bank_pins where character_id = cid;
  return jsonb_build_object('set', found,
    'locked_until', case when found then row_.locked_until else null end);
end;
$$;

-- Sets the PIN. Changing an existing PIN needs the current one.
create or replace function public.set_bank_pin(p_pin text, p_current_pin text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  err text;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  perform public._require_open_bank_account(cid);
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then raise exception 'Enter a 4-digit PIN'; end if;
  if exists (select 1 from public.bank_pins where character_id = cid) then
    err := public._check_bank_pin(cid, p_current_pin);
    if err is not null then return jsonb_build_object('ok', false, 'error', err); end if;
    update public.bank_pins set pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf')),
      updated_at = now() where character_id = cid;
  else
    insert into public.bank_pins (character_id, pin_hash)
      values (cid, extensions.crypt(p_pin, extensions.gen_salt('bf')));
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- Forgotten PIN: cleared at a bank branch, then the player sets a new one.
create or replace function public.reset_bank_pin()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid := public._my_character_id();
begin
  if auth.uid() is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  perform public._require_bank_location(cid);
  delete from public.bank_pins where character_id = cid;
  return jsonb_build_object('ok', true);
end;
$$;

drop function if exists public.bank_withdraw_cash(bigint);
drop function if exists public.bank_transfer_to_account(text, bigint, uuid);

create or replace function public.bank_withdraw_cash(p_amount bigint, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  w public.wallets%rowtype;
  cash_after bigint;
  bank_after bigint;
  clock jsonb;
  err text;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount greater than zero'; end if;
  perform public._require_open_bank_account(cid);
  err := public._check_bank_pin(cid, p_pin);
  if err is not null then return jsonb_build_object('ok', false, 'error', err); end if;
  select * into w from public.wallets where character_id = cid and user_id = uid for update;
  if not found then raise exception 'Wallet not found'; end if;
  if w.bank_balance < p_amount then raise exception 'Insufficient bank balance'; end if;
  cash_after := w.balance + p_amount;
  bank_after := w.bank_balance - p_amount;
  update public.wallets set balance = cash_after, bank_balance = bank_after where id = w.id;
  insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description,
    transaction_type, account, source, destination, balance_after, metadata)
  values (uid, w.id, cid, p_amount, 'income', 'withdrawal', 'Withdrawal from bank', 'withdrawal',
    'cash', 'bank', 'cash', cash_after, jsonb_build_object('bank_balance_after', bank_after));
  clock := public._advance_character_game_time(cid, 3);
  return jsonb_build_object('ok', true, 'cash', cash_after, 'bank', bank_after, 'amount', p_amount, 'game_time', clock);
end;
$$;

create or replace function public.bank_transfer_to_account(p_account_number text, p_amount bigint, p_request_id uuid, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  dest public.bank_accounts%rowtype;
  dest_name text;
  src_account text;
  sender public.wallets%rowtype;
  receiver public.wallets%rowtype;
  fee bigint;
  bank_after bigint;
  result jsonb;
  clock jsonb;
  err text;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null then raise exception 'Transfer request ID is required'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount greater than zero'; end if;

  perform pg_advisory_xact_lock(hashtextextended(cid::text || p_request_id::text, 0));
  select er.result into result from public.economy_request_results er
    where er.character_id = cid and er.request_id = p_request_id and er.operation = 'bank_transfer';
  if found then
    return result || jsonb_build_object('duplicate', true);
  end if;

  perform public._require_open_bank_account(cid);
  err := public._check_bank_pin(cid, p_pin);
  if err is not null then return jsonb_build_object('ok', false, 'error', err); end if;
  if p_account_number is null or p_account_number !~ '^[0-9]{10}$' then
    raise exception 'Enter a 10-digit account number';
  end if;
  select * into dest from public.bank_accounts where account_number = p_account_number;
  if not found then raise exception 'No account with that number'; end if;
  if dest.character_id = cid then raise exception 'That is your own account'; end if;
  select ch.name into dest_name from public.characters ch where ch.id = dest.character_id;
  select account.account_number into src_account from public.bank_accounts account where account.character_id = cid;

  perform 1 from public.wallets where character_id in (cid, dest.character_id) order by character_id for update;
  select * into sender from public.wallets where character_id = cid and user_id = uid;
  select * into receiver from public.wallets where character_id = dest.character_id;
  if not found then raise exception 'Recipient wallet not found'; end if;

  fee := public._bank_transfer_fee(p_amount);
  if sender.bank_balance < p_amount + fee then
    raise exception 'Insufficient bank balance for this transfer and its fee';
  end if;
  bank_after := sender.bank_balance - p_amount - fee;
  update public.wallets set bank_balance = bank_after where id = sender.id;
  update public.wallets set bank_balance = bank_balance + p_amount where id = receiver.id;

  insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description,
    transaction_type, account, source, destination, balance_after, metadata)
  values (uid, sender.id, cid, p_amount, 'expense', 'transfer',
    'Transfer to ' || dest_name || ' (' || dest.account_number || ')',
    'transfer', 'bank', 'bank', dest.account_number, sender.balance,
    jsonb_build_object('bank_balance_after', bank_after, 'to_account', dest.account_number));
  if fee > 0 then
    insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description,
      transaction_type, account, source, destination, balance_after, metadata)
    values (uid, sender.id, cid, fee, 'expense', 'bank_fee', 'Transfer fee (2%)',
      'fee', 'bank', 'bank', 'bank', sender.balance,
      jsonb_build_object('bank_balance_after', bank_after, 'transfer_amount', p_amount));
  end if;
  insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description,
    transaction_type, account, source, destination, balance_after, metadata)
  values (receiver.user_id, receiver.id, dest.character_id, p_amount, 'income', 'transfer',
    'Transfer received from ' || (select ch.name from public.characters ch where ch.id = cid),
    'transfer', 'bank', src_account, 'bank', receiver.balance,
    jsonb_build_object('bank_balance_after', receiver.bank_balance, 'from_account', src_account));

  clock := public._advance_character_game_time(cid, 3);
  result := jsonb_build_object('ok', true, 'amount', p_amount, 'fee', fee, 'bank', bank_after,
    'to_account', dest.account_number, 'to_name', dest_name, 'game_time', clock);
  insert into public.economy_request_results(character_id, request_id, operation, result)
    values (cid, p_request_id, 'bank_transfer', result);
  return result || jsonb_build_object('duplicate', false);
end;
$$;

revoke all on function public._check_bank_pin(uuid, text) from public, anon, authenticated;
revoke all on function public.bank_pin_status() from public, anon;
revoke all on function public.set_bank_pin(text, text) from public, anon;
revoke all on function public.reset_bank_pin() from public, anon;
revoke all on function public.bank_withdraw_cash(bigint, text) from public, anon;
revoke all on function public.bank_transfer_to_account(text, bigint, uuid, text) from public, anon;
grant execute on function public.bank_pin_status() to authenticated;
grant execute on function public.set_bank_pin(text, text) to authenticated;
grant execute on function public.reset_bank_pin() to authenticated;
grant execute on function public.bank_withdraw_cash(bigint, text) to authenticated;
grant execute on function public.bank_transfer_to_account(text, bigint, uuid, text) to authenticated;
