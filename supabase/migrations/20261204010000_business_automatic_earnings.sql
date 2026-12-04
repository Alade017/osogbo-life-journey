-- Business Phase 1: automatic earnings, tiers, staff and a settlement ledger.

alter table public.business_catalog
  add column if not exists tier smallint not null default 2 check (tier between 1 and 3),
  add column if not exists staff_cap smallint not null default 2 check (staff_cap >= 0),
  add column if not exists weekly_rent bigint not null default 0 check (weekly_rent >= 0),
  add column if not exists staff_daily_wage bigint not null default 0 check (staff_daily_wage >= 0);

alter table public.player_companies
  add column if not exists staff_count smallint not null default 0 check (staff_count >= 0);

create table if not exists public.business_settlements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.player_companies(id) on delete cascade,
  owner_character_id uuid not null,
  settled_at timestamptz not null default now(),
  hours numeric not null,
  sales bigint not null,
  rent bigint not null,
  wages bigint not null,
  dividends bigint not null,
  owner_net bigint not null
);
create index if not exists business_settlements_company_idx
  on public.business_settlements(company_id, settled_at desc);
alter table public.business_settlements enable row level security;

-- Settles one company up to now. Sales come from visitors and prices, less rent and staff wages.
-- A period that does not cover costs pays nothing. There is no 7-day cap: accrual is linear.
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
  -- Each staff member adds 10% to sales. Each service carries the existing 15% operating share.
  sales := greatest(0,
    sales * (1 + 0.1 * c.staff_count) * hours * (1 - 0.15 * jsonb_array_length(b.service_catalog)));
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

  insert into public.business_settlements(company_id, owner_character_id, hours, sales, rent, wages, dividends, owner_net)
    values (c.id, c.owner_character_id, hours, floor(sales)::bigint, floor(rent_due)::bigint,
      floor(wages_due)::bigint, dividends_total, owner_payout);
  update public.player_companies set accrued_at = now() where id = c.id;
  return jsonb_build_object('ok', true, 'companyId', c.id, 'earned', owner_payout, 'totalEarnings', payout);
end
$function$;

-- Settles every company that has not been settled for an hour. Run by pg_cron only.
create or replace function public._settle_all_companies()
returns integer
language plpgsql
security definer
set search_path to 'public'
as $function$
declare r record; n integer := 0;
begin
  perform pg_advisory_xact_lock(hashtextextended('osogbo-company-economy', 0));
  for r in select id from public.player_companies where accrued_at < now() - interval '1 hour' order by id loop
    perform public._settle_player_company_earnings(r.id);
    n := n + 1;
  end loop;
  return n;
end
$function$;
revoke all on function public._settle_all_companies() from public, anon, authenticated;

-- Settles the player's own companies when they open the business app.
create or replace function public.settle_my_companies()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare cid uuid := public._my_character_id(); r record; n integer := 0;
begin
  if cid is null then raise exception 'Create a character first'; end if;
  perform pg_advisory_xact_lock(hashtextextended('osogbo-company-economy', 0));
  for r in select id from public.player_companies
    where owner_character_id = cid and accrued_at < now() - interval '5 minutes' loop
    perform public._settle_player_company_earnings(r.id);
    n := n + 1;
  end loop;
  return jsonb_build_object('settled', n);
end
$function$;
revoke all on function public.settle_my_companies() from public, anon;
grant execute on function public.settle_my_companies() to authenticated;

-- Hires (+1) or dismisses (-1) one staff member. Earnings are settled first so wages run up to now.
create or replace function public.change_company_staff(p_company_id uuid, p_delta integer)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare cid uuid := public._my_character_id(); c public.player_companies%rowtype; b public.business_catalog%rowtype;
begin
  if cid is null then raise exception 'Create a character first'; end if;
  if p_delta not in (-1, 1) then raise exception 'Hire or dismiss one person at a time'; end if;
  perform pg_advisory_xact_lock(hashtextextended('osogbo-company-economy', 0));
  select * into c from public.player_companies
    where id = p_company_id and owner_character_id = cid for update;
  if not found then raise exception 'Company not found'; end if;
  perform public._settle_player_company_earnings(p_company_id);
  select * into c from public.player_companies where id = p_company_id;
  select * into b from public.business_catalog where id = c.business_id;
  if c.staff_count + p_delta < 0 then raise exception 'There is no staff to dismiss'; end if;
  if c.staff_count + p_delta > b.staff_cap then raise exception 'This business is at its staff limit'; end if;
  update public.player_companies set staff_count = staff_count + p_delta, updated_at = now()
    where id = p_company_id returning * into c;
  return jsonb_build_object('ok', true, 'staffCount', c.staff_count);
end
$function$;
revoke all on function public.change_company_staff(uuid, integer) from public, anon;
grant execute on function public.change_company_staff(uuid, integer) to authenticated;

-- Market and portfolio read, now with tiers, staff, rent and the last five settlements per company.
create or replace function public.get_business_and_investment_market()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare cid uuid := public._my_character_id();
begin
  if cid is null then raise exception 'Create a character first'; end if;
  return jsonb_build_object(
    'businesses', (select coalesce(jsonb_agg(jsonb_build_object('slug', b.slug, 'name', b.name, 'description', b.description,
      'location', b.location_slug, 'price', b.purchase_price, 'dailyCustomers', b.daily_customers, 'services', b.service_catalog,
      'tier', b.tier, 'staffCap', b.staff_cap, 'weeklyRent', b.weekly_rent, 'staffDailyWage', b.staff_daily_wage)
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
      'staffDailyWage', b.staff_daily_wage,
      'recentSettlements', (select coalesce(jsonb_agg(jsonb_build_object('settledAt', s.settled_at, 'sales', s.sales,
        'rent', s.rent, 'wages', s.wages, 'dividends', s.dividends, 'ownerNet', s.owner_net)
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

-- Rebalance the four existing businesses into their tiers. Visitor counts are scaled so each
-- business's daily net profit sits inside its tier's range after rent and staff wages.
do $$
declare
  r record;
  t jsonb;
  raw_now numeric;
  factor numeric;
  new_catalog jsonb;
  targets jsonb := '{
    "oke-fia-digital-studio": {"tier": 2, "cap": 2, "rent": 14000, "wage": 3000, "raw": 67143},
    "oja-oba-grocery": {"tier": 2, "cap": 3, "rent": 28000, "wage": 3000, "raw": 98571},
    "isale-osun-courier": {"tier": 3, "cap": 4, "rent": 60000, "wage": 5000, "raw": 226531},
    "city-centre-trading": {"tier": 3, "cap": 6, "rent": 120000, "wage": 5000, "raw": 595918}
  }'::jsonb;
begin
  for r in select id, slug, service_catalog from public.business_catalog
    where slug in (select jsonb_object_keys(targets)) loop
    t := targets -> r.slug;
    select sum((s->>'visitorsPerDay')::numeric * (s->>'defaultPrice')::numeric) into raw_now
      from jsonb_array_elements(r.service_catalog) s;
    factor := (t->>'raw')::numeric / raw_now;
    select jsonb_agg(jsonb_set(s, '{visitorsPerDay}',
      to_jsonb(greatest(1, round((s->>'visitorsPerDay')::numeric * factor))))) into new_catalog
      from jsonb_array_elements(r.service_catalog) s;
    update public.business_catalog set
      service_catalog = new_catalog,
      daily_customers = (select coalesce(sum((s->>'visitorsPerDay')::int), 0) from jsonb_array_elements(new_catalog) s),
      tier = (t->>'tier')::smallint,
      staff_cap = (t->>'cap')::smallint,
      weekly_rent = (t->>'rent')::bigint,
      staff_daily_wage = (t->>'wage')::bigint
    where id = r.id;
  end loop;
end
$$;

-- Hourly automatic settlement.
select cron.unschedule(jobid) from cron.job where jobname = 'settle-company-earnings';
select cron.schedule('settle-company-earnings', '0 * * * *', $$select public._settle_all_companies()$$);
