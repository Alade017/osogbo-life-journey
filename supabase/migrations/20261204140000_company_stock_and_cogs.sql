-- Business Phase 2: stock per service and cost of goods.
-- Each sale uses one unit of stock and sales are capped at stock on hand. Unmet demand is lost.
-- Cost of goods is paid when stock is bought from the owner's wallet, so settlement does not deduct it again.

-- 1. Wholesale unit cost per service: default price / 1.30 (the spec's 30% markup).
update public.business_catalog b
   set service_catalog = (
     select jsonb_agg(elem || jsonb_build_object('unitCost', round((elem->>'defaultPrice')::numeric / 1.30)) order by o)
       from jsonb_array_elements(b.service_catalog) with ordinality as t(elem, o)
   );

-- 2. Stock, auto-restock and demand carry-over per company.
alter table public.player_companies
  add column if not exists stock jsonb not null default '{}'::jsonb,
  add column if not exists auto_restock boolean not null default false,
  add column if not exists demand_carry jsonb not null default '{}'::jsonb;
alter table public.business_settlements
  add column if not exists stock_cost bigint not null default 0 check (stock_cost >= 0);

-- 3. Existing companies get one day of stock free, as a one-time transition.
update public.player_companies c
   set stock = (
     select coalesce(jsonb_object_agg(s->>'id', (s->>'visitorsPerDay')::integer), '{}'::jsonb)
       from jsonb_array_elements(b.service_catalog) s
   )
  from public.business_catalog b
 where b.id = c.business_id and c.stock = '{}'::jsonb;

-- 4. Settlement: sales are limited by stock. Cost of goods is not deducted here (it is paid at restock).
-- Auto-restock tops up from the owner's wallet when stock falls below half a day of demand.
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
  svc record;
  hours numeric;
  sales numeric := 0;
  rent_due numeric;
  wages_due numeric;
  payout bigint;
  owner_payout bigint := 0;
  dividend bigint;
  dividends_total bigint := 0;
  staff_factor numeric;
  service_factor numeric;
  sid text;
  unit_price numeric;
  visitors numeric;
  stock_units integer;
  sold integer;
  demand numeric;
  avail numeric;
  carry numeric;
  target integer;
  restock_units integer;
  unit_cost bigint;
  cost bigint;
  restock_total bigint := 0;
  new_stock jsonb;
  new_carry jsonb := '{}'::jsonb;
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

  staff_factor := 1 + 0.1 * c.staff_count;
  service_factor := 1 - 0.15 * jsonb_array_length(b.service_catalog);
  new_stock := c.stock;

  for svc in select elem from jsonb_array_elements(b.service_catalog) as t(elem) loop
    sid := svc.elem->>'id';
    unit_price := coalesce((c.service_prices->>sid)::numeric, (svc.elem->>'defaultPrice')::numeric);
    visitors := (svc.elem->>'visitorsPerDay')::numeric;
    stock_units := coalesce((c.stock->>sid)::integer, 0);
    demand := visitors / 24 * hours * staff_factor * service_factor;
    avail := coalesce((c.demand_carry->>sid)::numeric, 0) + demand;
    if stock_units >= floor(avail) then
      sold := floor(avail)::integer;
      carry := avail - floor(avail);
    else
      sold := stock_units;
      carry := 0;
    end if;
    sales := sales + sold * unit_price;
    new_stock := jsonb_set(new_stock, array[sid], to_jsonb(stock_units - sold));
    new_carry := jsonb_set(new_carry, array[sid], to_jsonb(carry));
  end loop;

  sales := greatest(0, sales) + c.visit_sales_pending;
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

  if c.auto_restock then
    for svc in select elem from jsonb_array_elements(b.service_catalog) as t(elem) loop
      sid := svc.elem->>'id';
      target := greatest(1, round((svc.elem->>'visitorsPerDay')::numeric))::integer;
      stock_units := coalesce((new_stock->>sid)::integer, 0);
      if stock_units < greatest(1, floor(target / 2)) then
        restock_units := target - stock_units;
        unit_cost := (svc.elem->>'unitCost')::bigint;
        cost := restock_units * unit_cost;
        select * into w from public.wallets
          where character_id = c.owner_character_id and user_id = c.owner_user_id for update;
        if found and w.balance >= cost then
          update public.wallets set balance = balance - cost, total_expenses = total_expenses + cost
            where id = w.id returning * into w;
          insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description,
            transaction_type, account, source, destination, balance_after, metadata)
          values (c.owner_user_id, w.id, c.owner_character_id, cost, 'expense', 'company_stock',
            'Auto-restock: ' || (svc.elem->>'name') || ' x' || restock_units || ' for ' || b.name,
            'purchase', 'cash', 'wallet', 'business', w.balance,
            jsonb_build_object('company_id', c.id, 'service_id', sid, 'units', restock_units));
          new_stock := jsonb_set(new_stock, array[sid], to_jsonb(target));
          restock_total := restock_total + cost;
        end if;
      end if;
    end loop;
  end if;

  insert into public.business_settlements(company_id, owner_character_id, hours, sales, rent, wages, dividends, owner_net, visit_sales, stock_cost)
    values (c.id, c.owner_character_id, hours, floor(sales)::bigint, floor(rent_due)::bigint,
      floor(wages_due)::bigint, dividends_total, owner_payout, c.visit_sales_pending, restock_total);
  update public.player_companies
    set accrued_at = now(), visit_sales_pending = 0, stock = new_stock, demand_carry = new_carry
    where id = c.id;
  return jsonb_build_object('ok', true, 'companyId', c.id, 'earned', owner_payout,
    'totalEarnings', payout, 'stockCost', restock_total);
end
$function$;

-- 5. Buying a company includes one day of opening stock, paid from the wallet.
create or replace function public.buy_player_company(p_business_slug text, p_request_id uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare uid uuid:=auth.uid(); cid uuid:=public._my_character_id(); b public.business_catalog%rowtype;
  w public.wallets%rowtype; company public.player_companies%rowtype; cached jsonb; initial_prices jsonb;
  opening_stock jsonb; stock_cost bigint; total bigint; result jsonb;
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

  select coalesce(jsonb_object_agg(service->>'id',(service->>'defaultPrice')::integer),'{}'::jsonb)
    into initial_prices from jsonb_array_elements(b.service_catalog) service;
  select coalesce(jsonb_object_agg(service->>'id',(service->>'visitorsPerDay')::integer),'{}'::jsonb),
         coalesce(sum((service->>'visitorsPerDay')::bigint * (service->>'unitCost')::bigint),0)
    into opening_stock, stock_cost from jsonb_array_elements(b.service_catalog) service;
  total := b.purchase_price + stock_cost;
  if w.balance < total then raise exception 'Insufficient cash'; end if;

  update public.wallets set balance=balance-total,total_expenses=total_expenses+total
    where id=w.id returning * into w;
  insert into public.player_companies(business_id,owner_user_id,owner_character_id,service_prices,stock)
    values(b.id,uid,cid,initial_prices,opening_stock) returning * into company;
  insert into public.player_company_shares(company_id,user_id,character_id,shares)
    values(company.id,uid,cid,10000);
  insert into public.transactions(user_id,wallet_id,character_id,amount,kind,category,description,
    transaction_type,account,source,destination,balance_after,metadata)
  values(uid,w.id,cid,b.purchase_price,'expense','company_purchase','Purchased '||b.name,
    'purchase','cash','wallet','business',w.balance+stock_cost,jsonb_build_object('company_id',company.id,'request_id',p_request_id));
  if stock_cost > 0 then
    insert into public.transactions(user_id,wallet_id,character_id,amount,kind,category,description,
      transaction_type,account,source,destination,balance_after,metadata)
    values(uid,w.id,cid,stock_cost,'expense','company_stock','Opening stock for '||b.name,
      'purchase','cash','wallet','business',w.balance,jsonb_build_object('company_id',company.id,'request_id',p_request_id));
  end if;
  result:=jsonb_build_object('operation','company_purchase','companyId',company.id,'paid',b.purchase_price,
    'stockCost',stock_cost,'businessSlug',p_business_slug);
  insert into public.economy_request_results(character_id,request_id,operation,result)
    values(cid,p_request_id,'company_purchase',result);
  return jsonb_build_object('ok',true,'duplicate',false,'companyId',company.id,'paid',b.purchase_price,
    'stockCost',stock_cost,'cash',w.balance);
end $function$;

-- 6. Visits settle first, then need a unit in stock.
create or replace function public.visit_player_company(p_company_id uuid, p_service_id text, p_request_id uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare uid uuid:=auth.uid(); cid uuid:=public._my_character_id();
  c public.player_companies%rowtype; b public.business_catalog%rowtype; w public.wallets%rowtype;
  svc jsonb; here uuid; price bigint; stock_units integer; cached jsonb; result jsonb;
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

  perform public._settle_player_company_earnings(c.id);
  select * into c from public.player_companies where id=p_company_id;
  stock_units:=coalesce((c.stock->>p_service_id)::integer,0);
  if stock_units < 1 then raise exception 'This service is out of stock right now'; end if;

  price:=coalesce((c.service_prices->>p_service_id)::bigint,(svc->>'defaultPrice')::bigint);
  select * into w from public.wallets where character_id=cid and user_id=uid for update;
  if not found then raise exception 'Wallet not found'; end if;
  if w.balance < price then raise exception 'Insufficient cash'; end if;
  update public.wallets set balance=balance-price,total_expenses=total_expenses+price
    where id=w.id returning * into w;
  update public.player_companies
    set visit_sales_pending=visit_sales_pending+price,
        stock=jsonb_set(stock, array[p_service_id], to_jsonb(stock_units-1))
    where id=c.id;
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

-- 7. Owner restocks one service from their wallet. Settles first so past hours use the old stock.
create or replace function public.restock_player_company(p_company_id uuid, p_service_id text, p_units integer, p_request_id uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare uid uuid:=auth.uid(); cid uuid:=public._my_character_id();
  c public.player_companies%rowtype; b public.business_catalog%rowtype; w public.wallets%rowtype;
  svc jsonb; unit_cost bigint; cost bigint; stock_units integer; cached jsonb; result jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('osogbo-company-economy',0));
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null then raise exception 'Restock request ID is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(cid::text||p_request_id::text,0));
  select er.result into cached from public.economy_request_results er where er.character_id=cid and er.request_id=p_request_id;
  if found then
    if cached->>'operation' is distinct from 'company_restock' then raise exception 'Request ID already used'; end if;
    if cached->>'companyId' is distinct from p_company_id::text or cached->>'serviceId' is distinct from p_service_id then
      raise exception 'Request ID belongs to different inputs'; end if;
    return jsonb_build_object('ok',true,'duplicate',true,'cost',cached->'cost');
  end if;
  select * into c from public.player_companies where id=p_company_id for update;
  if not found then raise exception 'Company not found'; end if;
  if c.owner_character_id<>cid then raise exception 'Only the owner can restock this company'; end if;
  select * into b from public.business_catalog where id=c.business_id;
  select elem into svc from jsonb_array_elements(b.service_catalog) as t(elem) where elem->>'id'=p_service_id;
  if svc is null then raise exception 'Service is not available'; end if;
  if p_units is null or p_units < 1 or p_units > 500 then raise exception 'Enter between 1 and 500 units'; end if;

  perform public._settle_player_company_earnings(c.id);
  select * into c from public.player_companies where id=p_company_id;
  stock_units:=coalesce((c.stock->>p_service_id)::integer,0);
  if stock_units + p_units > 500 then raise exception 'Stock is capped at 500 units for each service'; end if;

  unit_cost:=(svc->>'unitCost')::bigint;
  cost:=unit_cost*p_units;
  select * into w from public.wallets where character_id=cid and user_id=uid for update;
  if not found then raise exception 'Wallet not found'; end if;
  if w.balance < cost then raise exception 'Insufficient cash'; end if;
  update public.wallets set balance=balance-cost,total_expenses=total_expenses+cost
    where id=w.id returning * into w;
  update public.player_companies
    set stock=jsonb_set(stock, array[p_service_id], to_jsonb(stock_units+p_units))
    where id=c.id;
  insert into public.transactions(user_id,wallet_id,character_id,amount,kind,category,description,
    transaction_type,account,source,destination,balance_after,metadata)
  values(uid,w.id,cid,cost,'expense','company_stock','Restocked '||(svc->>'name')||' x'||p_units||' for '||b.name,
    'purchase','cash','wallet','business',w.balance,
    jsonb_build_object('company_id',c.id,'service_id',p_service_id,'units',p_units,'request_id',p_request_id));
  result:=jsonb_build_object('operation','company_restock','companyId',c.id,'serviceId',p_service_id,'units',p_units,'cost',cost);
  insert into public.economy_request_results(character_id,request_id,operation,result)
    values(cid,p_request_id,'company_restock',result);
  return jsonb_build_object('ok',true,'duplicate',false,'cost',cost,'stock',stock_units+p_units,'cash',w.balance);
end $function$;

-- 8. Owner turns auto-restock on or off. Settles first so the change applies from now on.
create or replace function public.set_company_auto_restock(p_company_id uuid, p_enabled boolean)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare cid uuid:=public._my_character_id(); c public.player_companies%rowtype;
begin
  if cid is null then raise exception 'Create a character first'; end if;
  select * into c from public.player_companies where id=p_company_id for update;
  if not found then raise exception 'Company not found'; end if;
  if c.owner_character_id<>cid then raise exception 'Only the owner can change this'; end if;
  perform public._settle_player_company_earnings(c.id);
  update public.player_companies set auto_restock=coalesce(p_enabled,false) where id=c.id;
  return jsonb_build_object('ok',true,'autoRestock',coalesce(p_enabled,false));
end $function$;

revoke all on function public.restock_player_company(uuid,text,integer,uuid) from public, anon;
grant execute on function public.restock_player_company(uuid,text,integer,uuid) to authenticated;
revoke all on function public.set_company_auto_restock(uuid,boolean) from public, anon;
grant execute on function public.set_company_auto_restock(uuid,boolean) to authenticated;

-- 9. Market payload: stock, auto-restock and stock cost in the owner's view.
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
      'stock', c.stock, 'autoRestock', c.auto_restock,
      'recentSettlements', (select coalesce(jsonb_agg(jsonb_build_object('settledAt', s.settled_at, 'sales', s.sales,
        'rent', s.rent, 'wages', s.wages, 'dividends', s.dividends, 'ownerNet', s.owner_net, 'visitSales', s.visit_sales,
        'stockCost', s.stock_cost)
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
