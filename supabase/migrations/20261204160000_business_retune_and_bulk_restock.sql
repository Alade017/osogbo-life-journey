-- Business retune: visitors and daily customers are 2.5 times higher, so a tier-2 company nets
-- about the tier-2 range after cost of goods, rent and one member of staff.
-- Owners restock in bulk only (30 to 500 units per order), and each service can hold up to 1,000 units.

update public.business_catalog b
   set service_catalog = (
     select jsonb_agg(
       jsonb_set(elem, '{visitorsPerDay}', to_jsonb(round((elem->>'visitorsPerDay')::numeric * 2.5)::integer))
       order by o)
       from jsonb_array_elements(b.service_catalog) with ordinality as t(elem, o)
   ),
   daily_customers = round(b.daily_customers * 2.5)::integer;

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
  if p_units is null or p_units < 30 or p_units > 500 then raise exception 'Restock in bulk: enter between 30 and 500 units'; end if;

  perform public._settle_player_company_earnings(c.id);
  select * into c from public.player_companies where id=p_company_id;
  stock_units:=coalesce((c.stock->>p_service_id)::integer,0);
  if stock_units + p_units > 1000 then raise exception 'Stock is capped at 1,000 units for each service'; end if;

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

-- Visitors see stock levels on the public company list, so they know a service is out of stock before paying.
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
      'location', b.location_slug, 'prices', c.service_prices, 'stock', c.stock, 'owner', ch.name, 'sharesForSale', c.shares_for_sale,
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
