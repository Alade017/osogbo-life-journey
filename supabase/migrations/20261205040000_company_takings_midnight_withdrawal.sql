-- Owner earnings collect in each company's takings instead of paying the wallet every hour.
-- Owners withdraw takings at any time, and whatever is left moves to the wallet at midnight (Lagos time).

alter table public.player_companies
  add column if not exists takings bigint not null default 0 check (takings >= 0);

-- Settlement adds the owner's share to takings instead of paying the wallet.
do $$
declare
  src text;
  old_block text := $old$    select * into w from public.wallets
      where character_id = c.owner_character_id and user_id = c.owner_user_id for update;
    if not found then raise exception 'Wallet not found'; end if;
    update public.wallets set balance = balance + owner_payout, total_income = total_income + owner_payout
      where id = w.id returning * into w;
    insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description,
      transaction_type, account, source, destination, balance_after, metadata)
    values (c.owner_user_id, w.id, c.owner_character_id, owner_payout, 'income', 'company_income',
      'Earnings from ' || b.name, 'income', 'cash', 'business', 'wallet', w.balance,
      jsonb_build_object('company_id', c.id, 'hours', hours));$old$;
  new_block text := $new$    update public.player_companies set takings = takings + owner_payout where id = c.id;$new$;
begin
  select pg_get_functiondef('public._settle_player_company_earnings(uuid)'::regprocedure) into src;
  if (length(src) - length(replace(src, old_block, ''))) / length(old_block) <> 1 then
    raise exception 'Owner payout block not found exactly once; settlement function was not changed';
  end if;
  src := replace(src, old_block, new_block);
  execute src;
end $$;

-- Moves a company's takings to its owner's wallet. Settles first, so income up to now is included.
create or replace function public._pay_out_company_takings(p_company_id uuid, p_description text)
returns bigint
language plpgsql
security definer
set search_path to ''
as $function$
declare
  c public.player_companies%rowtype;
  b public.business_catalog%rowtype;
  w public.wallets%rowtype;
  amount bigint;
begin
  perform public._settle_player_company_earnings(p_company_id);
  select * into c from public.player_companies where id = p_company_id for update;
  amount := c.takings;
  if amount < 1 then return 0; end if;
  select * into b from public.business_catalog where id = c.business_id;
  select * into w from public.wallets
    where character_id = c.owner_character_id and user_id = c.owner_user_id for update;
  if not found then raise exception 'Wallet not found'; end if;
  update public.wallets set balance = balance + amount, total_income = total_income + amount
    where id = w.id returning * into w;
  update public.player_companies set takings = 0 where id = c.id;
  insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description,
    transaction_type, account, source, destination, balance_after, metadata)
  values (c.owner_user_id, w.id, c.owner_character_id, amount, 'income', 'company_income',
    p_description || ' ' || b.name, 'income', 'cash', 'business', 'wallet', w.balance,
    jsonb_build_object('company_id', c.id));
  return amount;
end
$function$;

-- Owner withdraws takings now. Repeating a request ID never pays twice.
create or replace function public.withdraw_company_takings(p_company_id uuid, p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  c public.player_companies%rowtype;
  cached jsonb;
  amount bigint;
  result jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('osogbo-company-economy', 0));
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null then raise exception 'Withdrawal request ID is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(cid::text || p_request_id::text, 0));
  select er.result into cached from public.economy_request_results er
    where er.character_id = cid and er.request_id = p_request_id;
  if found then
    if cached->>'operation' is distinct from 'company_withdraw' then raise exception 'Request ID already used'; end if;
    if cached->>'companyId' is distinct from p_company_id::text then
      raise exception 'Request ID belongs to different inputs'; end if;
    return jsonb_build_object('ok', true, 'duplicate', true, 'amount', cached->'amount');
  end if;
  select * into c from public.player_companies where id = p_company_id;
  if not found then raise exception 'Company not found'; end if;
  if c.owner_character_id <> cid then raise exception 'Only the owner can withdraw from this company'; end if;

  amount := public._pay_out_company_takings(p_company_id, 'Withdrew takings from');
  if amount < 1 then raise exception 'No takings to withdraw yet'; end if;
  result := jsonb_build_object('operation', 'company_withdraw', 'companyId', p_company_id, 'amount', amount);
  insert into public.economy_request_results(character_id, request_id, operation, result)
    values (cid, p_request_id, 'company_withdraw', result);
  return jsonb_build_object('ok', true, 'duplicate', false, 'amount', amount);
end
$function$;

-- Midnight (Lagos time): every company's takings move to its owner's wallet.
create or replace function public._withdraw_all_company_takings()
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare
  r record;
  moved integer := 0;
begin
  perform pg_advisory_xact_lock(hashtextextended('osogbo-company-economy', 0));
  for r in select id from public.player_companies order by id loop
    if public._pay_out_company_takings(r.id, 'Automatic midnight withdrawal from') > 0 then
      moved := moved + 1;
    end if;
  end loop;
  return moved;
end
$function$;

do $$ begin
  perform cron.unschedule('withdraw-company-takings');
exception when others then null;
end $$;

-- 23:00 UTC is 00:00 in Lagos.
select cron.schedule('withdraw-company-takings', '0 23 * * *', $$select public._withdraw_all_company_takings()$$);

-- Show takings on each owned company.
do $$
declare
  src text;
  old_block text := $old$      'stock', c.stock, 'autoRestock', c.auto_restock,$old$;
  new_block text := $new$      'stock', c.stock, 'autoRestock', c.auto_restock, 'takings', c.takings,$new$;
begin
  select pg_get_functiondef('public.get_business_and_investment_market()'::regprocedure) into src;
  if (length(src) - length(replace(src, old_block, ''))) / length(old_block) <> 1 then
    raise exception 'Owned company block not found exactly once; market function was not changed';
  end if;
  src := replace(src, old_block, new_block);
  execute src;
end $$;
