-- Business Phase 1 follow-up: player visits, unique catalogue ownership, customer rebalance.

-- 1. Storage for visit revenue, folded into the next hourly settlement.
alter table public.player_companies
  add column if not exists visit_sales_pending bigint not null default 0 check (visit_sales_pending >= 0);
alter table public.business_settlements
  add column if not exists visit_sales bigint not null default 0 check (visit_sales >= 0);

-- 2. Catalogue businesses are unique: the first buyer owns them, others invest via shares.
create or replace function public.buy_player_company(p_business_slug text, p_request_id uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare uid uuid:=auth.uid(); cid uuid:=public._my_character_id(); b public.business_catalog%rowtype;
  w public.wallets%rowtype; company public.player_companies%rowtype; cached jsonb; initial_prices jsonb; result jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('osogbo-company-economy',0));
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null then raise exception 'Purchase request ID is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(cid::text||p_request_id::text,0));
  select er.result into cached from public.economy_request_results er where er.character_id=cid and er.request_id=p_request_id;
  if found then
    if cached->>'operation' is distinct from 'company_purchase' then raise exception 'Request ID already used'; end if;
    if cached->>'businessSlug' is distinct from p_business_slug then raise exception 'Request ID belongs to different inputs'; end if;
    return jsonb_build_object('ok',true,'duplicate',true,'companyId',cached->>'companyId','paid',cached->'paid');
  end if;
  select * into b from public.business_catalog where slug=p_business_slug and active;
  if not found then raise exception 'Company listing is not available'; end if;
  if exists(select 1 from public.player_companies where owner_character_id=cid and business_id=b.id) then
    raise exception 'You already own this company'; end if;
  if exists(select 1 from public.player_companies where business_id=b.id) then
    raise exception 'This business already has an owner. You can buy shares in it instead'; end if;
  select * into w from public.wallets where character_id=cid and user_id=uid for update;
  if not found then raise exception 'Wallet not found'; end if;
  if w.balance < b.purchase_price then raise exception 'Insufficient cash'; end if;
  select coalesce(jsonb_object_agg(service->>'id',(service->>'defaultPrice')::integer),'{}'::jsonb)
    into initial_prices from jsonb_array_elements(b.service_catalog) service;
  update public.wallets set balance=balance-b.purchase_price,total_expenses=total_expenses+b.purchase_price
    where id=w.id returning * into w;
  insert into public.player_companies(business_id,owner_user_id,owner_character_id,service_prices)
    values(b.id,uid,cid,initial_prices) returning * into company;
  insert into public.player_company_shares(company_id,user_id,character_id,shares)
    values(company.id,uid,cid,10000);
  insert into public.transactions(user_id,wallet_id,character_id,amount,kind,category,description,
    transaction_type,account,source,destination,balance_after,metadata)
  values(uid,w.id,cid,b.purchase_price,'expense','company_purchase','Purchased '||b.name,
    'purchase','cash','wallet','business',w.balance,jsonb_build_object('company_id',company.id,'request_id',p_request_id));
  result:=jsonb_build_object('operation','company_purchase','companyId',company.id,'paid',b.purchase_price,'businessSlug',p_business_slug);
  insert into public.economy_request_results(character_id,request_id,operation,result)
    values(cid,p_request_id,'company_purchase',result);
  return jsonb_build_object('ok',true,'duplicate',false,'companyId',company.id,'paid',b.purchase_price,'cash',w.balance);
end $function$;

-- 3. Player visit: a character standing at the business's location buys one service.
-- Money goes to the company's pending sales and is paid out at the next hourly settlement.
create or replace function public.visit_player_company(p_company_id uuid, p_service_id text, p_request_id uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare uid uuid:=auth.uid(); cid uuid:=public._my_character_id();
  c public.player_companies%rowtype; b public.business_catalog%rowtype; w public.wallets%rowtype;
  svc jsonb; here uuid; price bigint; cached jsonb; result jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('osogbo-company-economy',0));
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null then raise exception 'Visit request ID is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(cid::text||p_request_id::text,0));
  select er.result into cached from public.economy_request_results er where er.character_id=cid and er.request_id=p_request_id;
  if found then
    if cached->>'operation' is distinct from 'company_visit' then raise exception 'Request ID already used'; end if;
    if cached->>'companyId' is distinct from p_company_id::text or cached->>'serviceId' is distinct from p_service_id then
      raise exception 'Request ID belongs to different inputs'; end if;
    return jsonb_build_object('ok',true,'duplicate',true,'paid',cached->'paid');
  end if;
  select * into c from public.player_companies where id=p_company_id for update;
  if not found then raise exception 'Company not found'; end if;
  select * into b from public.business_catalog where id=c.business_id;
  if c.owner_character_id=cid then raise exception 'You cannot visit your own company'; end if;
  select l.id into here from public.locations l where l.slug=b.location_slug;
  if here is null or not exists(select 1 from public.characters ch where ch.id=cid and ch.current_location_id=here) then
    raise exception 'You need to be at % to use this service', b.name; end if;
  select elem into svc from jsonb_array_elements(b.service_catalog) as t(elem) where elem->>'id'=p_service_id;
  if svc is null then raise exception 'Service is not available'; end if;
  price:=coalesce((c.service_prices->>p_service_id)::bigint,(svc->>'defaultPrice')::bigint);
  select * into w from public.wallets where character_id=cid and user_id=uid for update;
  if not found then raise exception 'Wallet not found'; end if;
  if w.balance < price then raise exception 'Insufficient cash'; end if;
  update public.wallets set balance=balance-price,total_expenses=total_expenses+price
    where id=w.id returning * into w;
  update public.player_companies set visit_sales_pending=visit_sales_pending+price where id=c.id;
  insert into public.transactions(user_id,wallet_id,character_id,amount,kind,category,description,
    transaction_type,account,source,destination,balance_after,metadata)
  values(uid,w.id,cid,price,'expense','company_visit',(svc->>'name')||' at '||b.name,
    'purchase','cash','wallet','business',w.balance,
    jsonb_build_object('company_id',c.id,'service_id',p_service_id,'request_id',p_request_id));
  result:=jsonb_build_object('operation','company_visit','companyId',c.id,'serviceId',p_service_id,'paid',price);
  insert into public.economy_request_results(character_id,request_id,operation,result)
    values(cid,p_request_id,'company_visit',result);
  return jsonb_build_object('ok',true,'duplicate',false,'paid',price,'cash',w.balance);
end $function$;

revoke all on function public.visit_player_company(uuid,text,uuid) from public, anon;
grant execute on function public.visit_player_company(uuid,text,uuid) to authenticated;

-- 4. Settlement: pending visit revenue is added to sales once, then cleared.
create or replace function public._settle_player_company_earnings(p_company_id uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  c public.player_companies%rowtype;
  b public.business_catalog%rowtype;
  w public.wallets%rowtype;
  holder_wallet public.wallets%rowtype;
  h record;
  hours numeric;
  sales numeric;
  rent_due numeric;
  wages_due numeric;
  payout bigint;
  owner_payout bigint := 0;
  dividend bigint;
  dividends_total bigint := 0;
begin
  select * into c from public.player_companies where id = p_company_id for update;
  if not found then raise exception 'Company not found'; end if;
  perform 1 from public.wallets
    where character_id in (select character_id from public.player_company_shares where company_id = c.id)
    order by id for update;
  select * into b from public.business_catalog where id = c.business_id;
  hours := greatest(0, extract(epoch from (now() - c.accrued_at)) / 3600);
  if hours <= 0 then
    return jsonb_build_object('ok', true, 'companyId', c.id, 'earned', 0);
  end if;

  select coalesce(sum((s->>'visitorsPerDay')::numeric * (c.service_prices->>(s->>'id'))::numeric / 24), 0)
    into sales from jsonb_array_elements(b.service_catalog) s;
  sales := greatest(0,
    sales * (1 + 0.1 * c.staff_count) * hours * (1 - 0.15 * jsonb_array_length(b.service_catalog)));
  sales := sales + c.visit_sales_pending;
  rent_due := b.weekly_rent / 168.0 * hours;
  wages_due := c.staff_count * b.staff_daily_wage / 24.0 * hours;
  payout := floor(greatest(0, sales - rent_due - wages_due))::bigint;
  owner_payout := payout;

  if payout >= 1 then
    for h in
      select * from public.player_company_shares
      where company_id = c.id and character_id <> c.owner_character_id
      order by character_id for update
    loop
      dividend := floor(payout * h.shares / 10000.0)::bigint;
      if dividend > 0 then
        select * into holder_wallet from public.wallets
          where character_id = h.character_id and user_id = h.user_id for update;
        if not found then raise exception 'Investor wallet not found'; end if;
        update public.wallets set balance = balance + dividend, total_income = total_income + dividend
          where id = holder_wallet.id returning * into holder_wallet;
        insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description,
          transaction_type, account, source, destination, balance_after, metadata)
        values (h.user_id, holder_wallet.id, h.character_id, dividend, 'income', 'company_dividend',
          'Share of earnings from ' || b.name, 'income', 'cash', 'company', 'wallet', holder_wallet.balance,
          jsonb_build_object('company_id', c.id, 'shares', h.shares));
        owner_payout := owner_payout - dividend;
        dividends_total := dividends_total + dividend;
      end if;
    end loop;

    select * into w from public.wallets
      where character_id = c.owner_character_id and user_id = c.owner_user_id for update;
    if not found then raise exception 'Wallet not found'; end if;
    update public.wallets set balance = balance + owner_payout, total_income = total_income + owner_payout
      where id = w.id returning * into w;
    insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description,
      transaction_type, account, source, destination, balance_after, metadata)
    values (c.owner_user_id, w.id, c.owner_character_id, owner_payout, 'income', 'company_income',
      'Earnings from ' || b.name, 'income', 'cash', 'business', 'wallet', w.balance,
      jsonb_build_object('company_id', c.id, 'hours', hours));
  end if;

  insert into public.business_settlements(company_id, owner_character_id, hours, sales, rent, wages, dividends, owner_net, visit_sales)
    values (c.id, c.owner_character_id, hours, floor(sales)::bigint, floor(rent_due)::bigint,
      floor(wages_due)::bigint, dividends_total, owner_payout, c.visit_sales_pending);
  update public.player_companies set accrued_at = now(), visit_sales_pending = 0 where id = c.id;
  return jsonb_build_object('ok', true, 'companyId', c.id, 'earned', owner_payout, 'totalEarnings', payout);
end
$function$;

-- 5. Market payload: ownership of each catalogue business, the viewer's current location, visit revenue in history.
create or replace function public.get_business_and_investment_market()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare cid uuid := public._my_character_id();
begin
  if cid is null then raise exception 'Create a character first'; end if;
  return jsonb_build_object(
    'myLocationSlug', (select l.slug from public.characters ch join public.locations l on l.id = ch.current_location_id where ch.id = cid),
    'businesses', (select coalesce(jsonb_agg(jsonb_build_object('slug', b.slug, 'name', b.name, 'description', b.description,
      'location', b.location_slug, 'price', b.purchase_price, 'dailyCustomers', b.daily_customers, 'services', b.service_catalog,
      'tier', b.tier, 'staffCap', b.staff_cap, 'weeklyRent', b.weekly_rent, 'staffDailyWage', b.staff_daily_wage,
      'owned', exists(select 1 from public.player_companies pc where pc.business_id = b.id),
      'ownerName', (select ch.name from public.player_companies pc join public.characters ch on ch.id = pc.owner_character_id
        where pc.business_id = b.id limit 1))
      order by b.purchase_price), '[]'::jsonb) from public.business_catalog b where b.active),
    'companies', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', b.name, 'description', b.description,
      'location', b.location_slug, 'prices', c.service_prices, 'owner', ch.name, 'sharesForSale', c.shares_for_sale,
      'pricePerShare', greatest(1, floor(b.purchase_price / 10000.0)), 'isOwner', c.owner_character_id = cid)
      order by c.updated_at desc), '[]'::jsonb) from public.player_companies c
      join public.business_catalog b on b.id = c.business_id join public.characters ch on ch.id = c.owner_character_id),
    'products', (select coalesce(jsonb_agg(jsonb_build_object('slug', p.slug, 'name', p.name, 'description', p.description,
      'termDays', p.term_days, 'yieldBps', p.yield_bps, 'minAmount', p.minimum_amount, 'maxAmount', p.maximum_amount)
      order by p.term_days), '[]'::jsonb) from public.fixed_investment_products p where p.active),
    'myCompanies', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'slug', b.slug, 'name', b.name,
      'location', b.location_slug, 'purchasePrice', b.purchase_price, 'dailyCustomers', b.daily_customers,
      'services', b.service_catalog, 'prices', c.service_prices, 'accruedAt', c.accrued_at, 'sharesForSale', c.shares_for_sale,
      'tier', b.tier, 'staffCap', b.staff_cap, 'staffCount', c.staff_count, 'weeklyRent', b.weekly_rent,
      'staffDailyWage', b.staff_daily_wage, 'visitSalesPending', c.visit_sales_pending,
      'recentSettlements', (select coalesce(jsonb_agg(jsonb_build_object('settledAt', s.settled_at, 'sales', s.sales,
        'rent', s.rent, 'wages', s.wages, 'dividends', s.dividends, 'ownerNet', s.owner_net, 'visitSales', s.visit_sales)
        order by s.settled_at desc), '[]'::jsonb)
        from (select * from public.business_settlements x where x.company_id = c.id
          order by x.settled_at desc limit 5) s))
      order by c.updated_at desc), '[]'::jsonb) from public.player_companies c
      join public.business_catalog b on b.id = c.business_id where c.owner_character_id = cid),
    'myCompanyInvestments', (select coalesce(jsonb_agg(jsonb_build_object('companyId', c.id, 'name', b.name, 'shares', s.shares,
      'location', b.location_slug) order by b.name), '[]'::jsonb) from public.player_company_shares s
      join public.player_companies c on c.id = s.company_id join public.business_catalog b on b.id = c.business_id
      where s.character_id = cid and c.owner_character_id <> cid),
    'myInvestments', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'product', p.name, 'principal', i.principal,
      'maturesAt', i.matures_at, 'claimedAt', i.claimed_at, 'cancelledAt', i.cancelled_at, 'yieldBps', i.yield_bps)
      order by i.matures_at), '[]'::jsonb) from public.player_fixed_investments i
      join public.fixed_investment_products p on p.id = i.product_id where i.character_id = cid)
  );
end
$function$;

-- 6. Customer rebalance. Visitor counts scale up to the tier targets and prices and bounds scale down
-- by the same factor, so each business keeps its revenue. Existing company prices scale too, so
-- settlement does not inflate.
do $$
declare
  b record;
  target_map jsonb := '{"oke-fia-digital-studio":140,"oja-oba-grocery":180,"isale-osun-courier":340,"city-centre-trading":520}';
  total_now numeric;
  k numeric;
  new_catalog jsonb;
  new_total bigint;
begin
  for b in select * from public.business_catalog where slug in (select jsonb_object_keys(target_map)) loop
    select sum((elem->>'visitorsPerDay')::numeric) into total_now from jsonb_array_elements(b.service_catalog) as t(elem);
    k := (target_map->>b.slug)::numeric / total_now;

    select jsonb_agg(elem || jsonb_build_object(
        'visitorsPerDay', greatest(1, round((elem->>'visitorsPerDay')::numeric * k)),
        'defaultPrice', round((elem->>'defaultPrice')::numeric / k),
        'minPrice', round((elem->>'minPrice')::numeric / k),
        'maxPrice', round((elem->>'maxPrice')::numeric / k))
      order by o)
      into new_catalog
      from jsonb_array_elements(b.service_catalog) with ordinality as t(elem, o);

    select sum((elem->>'visitorsPerDay')::bigint) into new_total from jsonb_array_elements(new_catalog) as t(elem);

    update public.business_catalog set service_catalog = new_catalog, daily_customers = new_total::integer where id = b.id;

    update public.player_companies c set service_prices = coalesce((
        select jsonb_object_agg(p.key, round((p.value #>> '{}')::numeric / k))
        from jsonb_each(c.service_prices) p), '{}'::jsonb)
      where c.business_id = b.id;
  end loop;
end $$;
