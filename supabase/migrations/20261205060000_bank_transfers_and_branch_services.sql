-- Bank transfers, phone withdrawals and branch-only complaints.
-- Account numbers: Meridian Bank accounts start with 1, Cedar (and Cedarline) accounts with 2.
-- Existing Meridian numbers are kept; existing Cedar numbers are moved from 1 to 2 (same last nine digits).
-- Transfers of more than 50,000 carry a 2% fee charged to the sender.

-- Fee rule in one place: 2% of the amount for transfers above 50,000.
create or replace function public._bank_transfer_fee(p_amount bigint)
returns bigint
language sql
immutable
set search_path = ''
as $$
  select case when p_amount > 50000 then floor(p_amount * 2 / 100)::bigint else 0::bigint end;
$$;

-- Account numbers by brand. The shared sequence gives the same nine-digit tail for either brand.
create or replace function public.open_bank_account()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_player public.characters%rowtype;
  v_account public.bank_accounts%rowtype;
  v_branch public.locations%rowtype;
  v_seq bigint;
begin
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;

  select * into v_player from public.characters
    where user_id = v_user_id order by created_at desc limit 1 for update;
  if not found then raise exception 'NO_CHARACTER'; end if;

  select * into v_branch from public.locations location
    where location.id = v_player.current_location_id and location.type = 'bank' and location.is_active;
  if not found then raise exception 'VISIT_BANK_BRANCH'; end if;

  if exists (select 1 from public.bank_accounts where character_id = v_player.id) then
    select * into v_account from public.bank_accounts where character_id = v_player.id;
  else
    v_seq := nextval('public.bank_account_number_seq');
    insert into public.bank_accounts (character_id, branch_location_id, account_number)
    values (v_player.id, v_branch.id,
      (case when v_branch.name ilike 'Meridian%' then '1' else '2' end)
        || lpad((v_seq - 1000000000)::text, 9, '0'));
    select * into v_account from public.bank_accounts where character_id = v_player.id;
  end if;

  return jsonb_build_object(
    'id', v_account.id,
    'account_number', v_account.account_number,
    'branch_location_id', v_account.branch_location_id,
    'branch_name', v_branch.name,
    'opened_at', v_account.opened_at
  );
end;
$function$;

-- Move existing Cedar account numbers from 1 to 2. Meridian accounts are left as they are.
update public.bank_accounts account
set account_number = '2' || substr(account.account_number, 2)
from public.locations location
where location.id = account.branch_location_id
  and location.name not ilike 'Meridian%'
  and account.account_number like '1%';

-- Withdraw bank money to cash from the phone. No branch visit needed; an open account is required.
create or replace function public.bank_withdraw_cash(p_amount bigint)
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
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount greater than zero'; end if;
  perform public._require_open_bank_account(cid);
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
  return jsonb_build_object('cash', cash_after, 'bank', bank_after, 'amount', p_amount, 'game_time', clock);
end;
$$;

-- Confirm who holds an account before sending money.
create or replace function public.bank_lookup_account(p_account_number text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  acct record;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_account_number is null or p_account_number !~ '^[0-9]{10}$' then
    raise exception 'Enter a 10-digit account number';
  end if;
  select account.account_number, account.character_id, location.name as bank_name, ch.name as holder_name
    into acct
    from public.bank_accounts account
    join public.locations location on location.id = account.branch_location_id
    join public.characters ch on ch.id = account.character_id
    where account.account_number = p_account_number;
  if not found then raise exception 'No account with that number'; end if;
  if acct.character_id = cid then raise exception 'That is your own account'; end if;
  return jsonb_build_object('account_number', acct.account_number, 'bank_name', acct.bank_name,
    'holder_name', acct.holder_name);
end;
$$;

-- Send bank money to another account from the phone. A repeated request ID never sends twice.
create or replace function public.bank_transfer_to_account(p_account_number text, p_amount bigint, p_request_id uuid)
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
  if p_account_number is null or p_account_number !~ '^[0-9]{10}$' then
    raise exception 'Enter a 10-digit account number';
  end if;
  select * into dest from public.bank_accounts where account_number = p_account_number;
  if not found then raise exception 'No account with that number'; end if;
  if dest.character_id = cid then raise exception 'That is your own account'; end if;
  select ch.name into dest_name from public.characters ch where ch.id = dest.character_id;
  select account.account_number into src_account from public.bank_accounts account where account.character_id = cid;

  -- Lock both wallets in one fixed order so two transfers can never deadlock each other.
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

-- Complaints are filed at a bank branch (not an ATM), where staff can see the account.
create table if not exists public.bank_complaints (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters(id) on delete cascade,
  branch_location_id uuid not null references public.locations(id),
  subject text not null check (char_length(subject) between 3 and 80),
  details text not null check (char_length(details) between 10 and 1000),
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now()
);
create index if not exists bank_complaints_character_idx on public.bank_complaints (character_id, created_at desc);
alter table public.bank_complaints enable row level security;
revoke all on public.bank_complaints from public, anon, authenticated;
grant all on public.bank_complaints to service_role;

create or replace function public.bank_file_complaint(p_subject text, p_details text, p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  branch uuid;
  open_count integer;
  new_id uuid;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null then raise exception 'Complaint request ID is required'; end if;

  perform pg_advisory_xact_lock(hashtextextended(cid::text || p_request_id::text, 0));
  if exists (select 1 from public.economy_request_results er
    where er.character_id = cid and er.request_id = p_request_id and er.operation = 'bank_complaint') then
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;

  perform public._require_open_bank_account(cid);
  select c.current_location_id into branch from public.characters c where c.id = cid;
  if not exists (select 1 from public.locations l where l.id = branch and l.type = 'bank' and l.is_active) then
    raise exception 'Complaints are filed at a bank branch';
  end if;
  select count(*) into open_count from public.bank_complaints where character_id = cid and status = 'open';
  if open_count >= 5 then raise exception 'You already have 5 open complaints. Wait for the bank to resolve them.'; end if;

  insert into public.bank_complaints (character_id, branch_location_id, subject, details)
    values (cid, branch, btrim(p_subject), btrim(p_details))
    returning id into new_id;
  insert into public.economy_request_results(character_id, request_id, operation, result)
    values (cid, p_request_id, 'bank_complaint', jsonb_build_object('ok', true, 'id', new_id));
  return jsonb_build_object('ok', true, 'duplicate', false, 'id', new_id);
end;
$$;

create or replace function public.my_bank_complaints()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'subject', c.subject, 'details', c.details,
    'status', c.status, 'created_at', c.created_at, 'branch_name', l.name) order by c.created_at desc), '[]'::jsonb)
  from (select * from public.bank_complaints where character_id = public._my_character_id()
    order by created_at desc limit 20) c
  join public.locations l on l.id = c.branch_location_id;
$$;

revoke all on function public._bank_transfer_fee(bigint) from public, anon, authenticated;
revoke all on function public.bank_withdraw_cash(bigint) from public, anon;
revoke all on function public.bank_lookup_account(text) from public, anon;
revoke all on function public.bank_transfer_to_account(text, bigint, uuid) from public, anon;
revoke all on function public.bank_file_complaint(text, text, uuid) from public, anon;
revoke all on function public.my_bank_complaints() from public, anon;
grant execute on function public.bank_withdraw_cash(bigint) to authenticated;
grant execute on function public.bank_lookup_account(text) to authenticated;
grant execute on function public.bank_transfer_to_account(text, bigint, uuid) to authenticated;
grant execute on function public.bank_file_complaint(text, text, uuid) to authenticated;
grant execute on function public.my_bank_complaints() to authenticated;
