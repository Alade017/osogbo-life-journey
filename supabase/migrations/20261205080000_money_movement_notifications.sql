-- Every credit or debit in the listed categories also appears in the player's notifications.
-- The notifications realtime channel plays the notification chime when a row arrives.
create or replace function public._notify_money_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  is_credit boolean := new.kind = 'income';
begin
  if new.amount is null or new.amount <= 0 then return new; end if;
  if not (
    (new.kind = 'income' and new.category in (
      'company_dividend', 'company_income', 'stall_income', 'stall_takings', 'transfer', 'withdrawal'))
    or (new.kind = 'expense' and new.category in (
      'food', 'food_delivery', 'deposit', 'transfer', 'bank_fee'))
  ) then
    return new;
  end if;

  insert into public.notifications(user_id, character_id, title, body, kind)
  values (
    new.user_id,
    new.character_id,
    case when is_credit then 'Money credited' else 'Money debited' end,
    '₦' || to_char(new.amount, 'FM999,999,999,999') || (case when is_credit then ' in: ' else ' out: ' end)
      || coalesce(nullif(new.description, ''), new.category),
    case when is_credit then 'money_credit' else 'money_debit' end
  );
  return new;
end;
$$;

drop trigger if exists t_notify_money_movement on public.transactions;
create trigger t_notify_money_movement
  after insert on public.transactions
  for each row execute function public._notify_money_movement();

revoke all on function public._notify_money_movement() from public, anon, authenticated;
