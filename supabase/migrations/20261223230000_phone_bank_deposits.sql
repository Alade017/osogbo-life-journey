-- Deposits from the phone: the player no longer has to visit a bank branch or ATM.
-- An open bank account is still required (checked in bank_deposit_cash).
create or replace function public.deposit_cash(p_amount bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare uid uuid := auth.uid(); cid uuid := public._my_character_id(); c public.characters%rowtype;
  w public.wallets%rowtype; cash_after bigint; bank_after bigint; clock jsonb;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount greater than zero'; end if;
  select * into c from public.characters where id = cid and user_id = uid for update;
  if not found then raise exception 'Character not found'; end if;
  select * into w from public.wallets where character_id = cid and user_id = uid for update;
  if not found then raise exception 'Wallet not found'; end if;
  if w.balance < p_amount then raise exception 'Insufficient cash'; end if;
  cash_after := w.balance - p_amount; bank_after := w.bank_balance + p_amount;
  update public.wallets set balance = cash_after, bank_balance = bank_after where id = w.id;
  insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category,
    description, transaction_type, account, source, destination, balance_after, metadata)
  values (uid, w.id, cid, p_amount, 'expense', 'deposit', 'Deposit to Osogbo City Bank',
    'deposit', 'cash', 'cash', 'bank', cash_after, jsonb_build_object('bank_balance_after', bank_after));
  clock := public._advance_character_game_time(cid, 3);
  return jsonb_build_object('cash', cash_after, 'bank', bank_after, 'amount', p_amount, 'game_time', clock);
end
$$;
