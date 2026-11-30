-- Stall sales, salesmen and takings.
--   * Stalls close automatically from 00:00 to 07:00 Lagos time (shared world clock).
--   * Sales happen hour by hour while the stall is open and has a current lease:
--     NPC customers buy by demand, and real players buy through purchase_player_stall_item.
--   * Every sale goes into the stall's takings. Takings pay salesmen and can be withdrawn.
--   * Salesmen cost 50,000 a week and are paid even when nothing sells. Unpaid wages are
--     arrears; a salesman with arrears stops boosting sales until they are cleared.
--   * Passive stall income is retired: sales are the only income.

alter table public.player_stalls
  add column if not exists takings_minor bigint not null default 0 check (takings_minor >= 0),
  add column if not exists sales_settled_at timestamptz not null default now();

create table if not exists public.stall_sales (
  id bigint generated always as identity primary key,
  stall_id uuid not null references public.player_stalls(id) on delete cascade,
  item_id uuid not null references public.inventory_items(id),
  buyer_kind text not null check (buyer_kind in ('npc', 'player')),
  quantity integer not null check (quantity > 0),
  amount_minor bigint not null check (amount_minor >= 0),
  sold_at timestamptz not null
);
create index if not exists stall_sales_stall_time_idx on public.stall_sales (stall_id, sold_at);

create table if not exists public.stall_salesmen (
  id uuid primary key default gen_random_uuid(),
  stall_id uuid not null references public.player_stalls(id) on delete cascade,
  user_id uuid not null,
  name text not null check (char_length(name) between 2 and 40),
  wage_minor bigint not null default 50000 check (wage_minor >= 0),
  next_wage_due timestamptz not null default now() + interval '7 days',
  arrears_minor bigint not null default 0 check (arrears_minor >= 0),
  hired_at timestamptz not null default now()
);

alter table public.stall_sales enable row level security;
alter table public.stall_salesmen enable row level security;

create policy stall_sales_owner_read on public.stall_sales
  for select to authenticated
  using (exists (select 1 from public.player_stalls s where s.id = stall_id and s.user_id = auth.uid()));
create policy stall_salesmen_owner_read on public.stall_salesmen
  for select to authenticated using (user_id = auth.uid());

revoke all on public.stall_sales, public.stall_salesmen from anon;

create or replace function public._stall_closed_hour(p_at timestamptz)
returns boolean
language sql
stable
set search_path to 'public'
as $$
  select extract(hour from p_at at time zone 'Africa/Lagos')::int between 0 and 6
$$;

-- Pays salesmen's wages that are due. Wages come from takings; any shortfall becomes arrears.
create or replace function public._pay_stall_wages(p_stall uuid, p_now timestamptz)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  stall_takings bigint;
  man record;
  owed bigint;
  paid bigint;
  due timestamptz;
  steps integer;
begin
  select takings_minor into stall_takings from public.player_stalls where id = p_stall for update;
  if not found then return; end if;
  for man in select * from public.stall_salesmen where stall_id = p_stall for update loop
    owed := man.arrears_minor;
    due := man.next_wage_due;
    steps := 0;
    while due <= p_now and steps < 52 loop
      owed := owed + man.wage_minor;
      due := due + interval '7 days';
      steps := steps + 1;
    end loop;
    paid := least(owed, stall_takings);
    stall_takings := stall_takings - paid;
    update public.stall_salesmen
      set next_wage_due = due, arrears_minor = owed - paid
      where id = man.id;
  end loop;
  update public.player_stalls set takings_minor = stall_takings where id = p_stall;
end
$$;

-- Settles sales hour by hour since the last settlement, paying wages first.
-- Only completed hours are counted; the current hour is counted once it has passed.
create or replace function public._settle_stall_sales(p_stall uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  s public.player_stalls%rowtype;
  hour_at timestamptz;
  start_at timestamptz;
  hr integer;
  boost numeric;
  time_mult numeric;
  it record;
  expected numeric;
  whole integer;
  fraction numeric;
  sold integer;
  amount bigint;
  earned bigint := 0;
begin
  perform public._pay_stall_wages(p_stall, now());
  select * into s from public.player_stalls where id = p_stall for update;
  if not found then return; end if;

  start_at := greatest(s.sales_settled_at, now() - interval '168 hours');
  hour_at := date_trunc('hour', start_at);
  while hour_at < date_trunc('hour', now()) loop
    if s.is_open
      and not public._stall_closed_hour(hour_at)
      and public._market_stall_active(s.character_id, hour_at) then
      hr := extract(hour from hour_at at time zone 'Africa/Lagos')::int;
      time_mult := case when hr between 7 and 16 then 1.0 when hr between 17 and 20 then 1.4 else 0.6 end;
      select 1 + 0.25 * least(2, count(*)) into boost
        from public.stall_salesmen where stall_id = p_stall and arrears_minor = 0;
      for it in
        select si.id, si.item_id, si.quantity, si.price_minor, si.reference_buy_price
        from public.stall_items si
        where si.stall_id = p_stall and si.quantity > 0
      loop
        expected := 0.6 * time_mult * boost
          * least(1.5, greatest(0.1, it.reference_buy_price::numeric / it.price_minor::numeric));
        whole := floor(expected)::integer;
        fraction := expected - whole;
        sold := whole + case
          when (abs(hashtextextended(p_stall::text || it.item_id::text || hour_at::text, 0)) % 1000) / 1000.0 < fraction
          then 1 else 0 end;
        sold := least(sold, it.quantity);
        if sold > 0 then
          amount := sold * it.price_minor;
          update public.stall_items set quantity = quantity - sold, updated_at = now() where id = it.id;
          insert into public.stall_sales (stall_id, item_id, buyer_kind, quantity, amount_minor, sold_at)
            values (p_stall, it.item_id, 'npc', sold, amount, hour_at);
          earned := earned + amount;
        end if;
      end loop;
    end if;
    hour_at := hour_at + interval '1 hour';
  end loop;

  update public.player_stalls
    set takings_minor = takings_minor + earned,
        sales_settled_at = greatest(sales_settled_at, date_trunc('hour', now()))
    where id = p_stall;
end
$$;

create or replace function public.save_player_stall(p_name text, p_goods text, p_is_open boolean)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  uid uuid := auth.uid();
  cid uuid;
  stamp timestamptz;
  v_stall_id uuid;
  category_id text := public._stall_category_id(p_goods);
  category_label text;
  clean_name text := btrim(coalesce(p_name, ''));
  should_open boolean := coalesce(p_is_open, false);
begin
  if uid is null or not exists (
    select 1 from auth.users account where account.id = uid and not coalesce(account.is_anonymous, false)
  ) then raise exception 'REGISTERED_ACCOUNT_REQUIRED'; end if;
  if length(clean_name) not between 2 and 64 then
    raise exception 'Use a stall name of 2 to 64 characters';
  end if;
  select character.id into cid from public.characters character where character.user_id = uid for update;
  if cid is null then raise exception 'Create a character first'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('stall-sales:' || uid::text, 0));
  stamp := clock_timestamp();
  if not public._market_stall_active(cid, stamp) then raise exception 'Rent a current stall before saving'; end if;
  if should_open and public._stall_closed_hour(stamp) then
    raise exception 'The stall opens again at 07:00';
  end if;
  select label into category_label from public.stall_categories where id = category_id;

  -- Settle sales made under the old open/closed state before changing it.
  select s.id into v_stall_id from public.player_stalls s where s.user_id = uid;
  if v_stall_id is not null then perform public._settle_stall_sales(v_stall_id); end if;

  insert into public.player_stalls (user_id, character_id, name, goods, is_open, stall_category, updated_at)
    values (uid, cid, clean_name, category_label, should_open, category_id, stamp)
  on conflict (user_id) do update set
    character_id = excluded.character_id,
    name = excluded.name,
    goods = excluded.goods,
    is_open = excluded.is_open,
    stall_category = excluded.stall_category,
    updated_at = excluded.updated_at
  returning id into v_stall_id;
  return jsonb_build_object('ok', true, 'isOpen', should_open, 'category', category_id);
end
$$;

create or replace function public._close_market_stall_for_cycle()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  owner_id uuid;
  v_stall_id uuid;
begin
  if old.status = 'current' and new.status in ('due', 'grace', 'rescue', 'repossessed') then
    select tenancy.user_id into owner_id
    from public.player_properties tenancy
    where tenancy.id = new.player_property_id
      and exists (select 1 from public.game_properties listing
        where listing.id = tenancy.property_id and listing.property_type = 'market_stall');
    if owner_id is not null then
      select s.id into v_stall_id from public.player_stalls s where s.user_id = owner_id;
      if v_stall_id is not null then
        perform public._settle_stall_sales(v_stall_id);
        update public.player_stalls set is_open = false, updated_at = clock_timestamp() where id = v_stall_id;
      end if;
      update public.stall_income_state set is_open = false where user_id = owner_id;
    end if;
  end if;
  return new;
end
$$;

create or replace function public.stock_stall_from_market(
  p_item_id uuid,
  p_quantity integer,
  p_price_minor bigint,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  uid uuid := auth.uid();
  cid uuid;
  st public.player_stalls%rowtype;
  item public.inventory_items%rowtype;
  held public.player_market_stock%rowtype;
  v_stock public.stall_items%rowtype;
  listings integer;
  cached jsonb;
  operation text;
  result jsonb;
begin
  if uid is null or not exists (
    select 1 from auth.users account where account.id = uid and not coalesce(account.is_anonymous, false)
  ) then raise exception 'REGISTERED_ACCOUNT_REQUIRED'; end if;
  if p_request_id is null then raise exception 'REQUEST_ID_REQUIRED'; end if;
  select id into cid from public.characters where user_id = uid;
  if cid is null then raise exception 'CREATE_CHARACTER_FIRST'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(cid::text || p_request_id::text, 0));

  select receipt.operation, receipt.result into operation, cached
    from public.economy_request_results receipt
    where receipt.character_id = cid and receipt.request_id = p_request_id;
  if found then
    if operation <> 'stall_market_stock' then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
    return cached || jsonb_build_object('duplicate', true);
  end if;

  perform public._receive_stall_deliveries(cid);
  select * into st from public.player_stalls where user_id = uid and character_id = cid for update;
  if not found or not public._market_stall_active(cid, now()) then raise exception 'RENT_A_CURRENT_STALL'; end if;
  perform public._settle_stall_sales(st.id);

  if p_quantity is null or p_quantity < 1 or p_quantity > 999 then raise exception 'INVALID_STOCK_QUANTITY'; end if;
  select * into item from public.inventory_items where id = p_item_id;
  if not found or not item.sellable or item.buy_price <= 0 then raise exception 'ITEM_NOT_SELLABLE'; end if;
  if p_price_minor is null or p_price_minor < item.buy_price
    or p_price_minor::numeric > item.buy_price::numeric * 5 then
    raise exception 'PRICE_OUT_OF_RANGE';
  end if;

  select * into held from public.player_market_stock
    where character_id = cid and item_id = item.id for update;
  if not found or held.quantity < p_quantity then raise exception 'NOT_ENOUGH_MARKET_STOCK'; end if;
  update public.player_market_stock set quantity = quantity - p_quantity, updated_at = now()
    where character_id = cid and item_id = item.id;

  select * into v_stock from public.stall_items where stall_id = st.id and item_id = item.id for update;
  if found then
    if v_stock.quantity + p_quantity > 999 then raise exception 'STALL_STOCK_LIMIT'; end if;
    update public.stall_items
      set quantity = quantity + p_quantity, reference_buy_price = item.buy_price,
        price_minor = p_price_minor, updated_at = now()
      where id = v_stock.id returning * into v_stock;
  else
    select count(*) into listings from public.stall_items where stall_id = st.id;
    if listings >= 20 then raise exception 'STALL_LISTING_LIMIT'; end if;
    insert into public.stall_items (stall_id, item_id, reference_buy_price, price_minor, quantity)
      values (st.id, item.id, item.buy_price, p_price_minor, p_quantity)
      returning * into v_stock;
  end if;

  result := jsonb_build_object('ok', true, 'itemId', item.id, 'quantity', v_stock.quantity,
    'priceMinor', v_stock.price_minor);
  insert into public.economy_request_results (character_id, request_id, operation, result)
    values (cid, p_request_id, 'stall_market_stock', result);
  return result || jsonb_build_object('duplicate', false);
end
$$;

create or replace function public.hire_stall_salesman(p_name text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  uid uuid := auth.uid();
  cid uuid;
  st public.player_stalls%rowtype;
  headcount integer;
  clean_name text := btrim(coalesce(p_name, ''));
  new_id uuid;
begin
  if uid is null or not exists (
    select 1 from auth.users account where account.id = uid and not coalesce(account.is_anonymous, false)
  ) then raise exception 'REGISTERED_ACCOUNT_REQUIRED'; end if;
  if char_length(clean_name) not between 2 and 40 then raise exception 'INVALID_NAME'; end if;
  select id into cid from public.characters where user_id = uid;
  if cid is null then raise exception 'CREATE_CHARACTER_FIRST'; end if;
  select * into st from public.player_stalls where user_id = uid and character_id = cid for update;
  if not found or not public._market_stall_active(cid, now()) then raise exception 'RENT_A_CURRENT_STALL'; end if;
  perform public._settle_stall_sales(st.id);
  select count(*) into headcount from public.stall_salesmen where stall_id = st.id;
  if headcount >= 2 then raise exception 'SALESMAN_LIMIT'; end if;
  insert into public.stall_salesmen (stall_id, user_id, name)
    values (st.id, uid, clean_name) returning id into new_id;
  return jsonb_build_object('id', new_id, 'name', clean_name, 'wage', 50000);
end
$$;

create or replace function public.dismiss_stall_salesman(p_salesman_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  uid uuid := auth.uid();
  man public.stall_salesmen%rowtype;
begin
  if uid is null then raise exception 'REGISTERED_ACCOUNT_REQUIRED'; end if;
  select sm.* into man from public.stall_salesmen sm
    join public.player_stalls st on st.id = sm.stall_id
    where sm.id = p_salesman_id and st.user_id = uid for update of sm;
  if not found then raise exception 'SALESMAN_NOT_FOUND'; end if;
  perform public._settle_stall_sales(man.stall_id);
  select * into man from public.stall_salesmen where id = p_salesman_id;
  if man.arrears_minor > 0 then raise exception 'SALESMAN_HAS_UNPAID_WAGES'; end if;
  delete from public.stall_salesmen where id = p_salesman_id;
  return jsonb_build_object('ok', true);
end
$$;

create or replace function public.withdraw_stall_takings(p_amount bigint, p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  uid uuid := auth.uid();
  cid uuid;
  st public.player_stalls%rowtype;
  cached jsonb;
  operation text;
  result jsonb;
  cash bigint;
begin
  if uid is null or not exists (
    select 1 from auth.users account where account.id = uid and not coalesce(account.is_anonymous, false)
  ) then raise exception 'REGISTERED_ACCOUNT_REQUIRED'; end if;
  if p_request_id is null then raise exception 'REQUEST_ID_REQUIRED'; end if;
  select id into cid from public.characters where user_id = uid;
  if cid is null then raise exception 'CREATE_CHARACTER_FIRST'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(cid::text || p_request_id::text, 0));

  select receipt.operation, receipt.result into operation, cached
    from public.economy_request_results receipt
    where receipt.character_id = cid and receipt.request_id = p_request_id;
  if found then
    if operation <> 'stall_takings_withdrawal' then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
    return cached || jsonb_build_object('duplicate', true);
  end if;

  select * into st from public.player_stalls where user_id = uid and character_id = cid for update;
  if not found then raise exception 'RENT_A_CURRENT_STALL'; end if;
  perform public._settle_stall_sales(st.id);
  select * into st from public.player_stalls where id = st.id;
  if p_amount is null or p_amount <= 0 or p_amount > st.takings_minor then
    raise exception 'INSUFFICIENT_TAKINGS';
  end if;
  update public.player_stalls set takings_minor = takings_minor - p_amount, updated_at = clock_timestamp()
    where id = st.id;
  perform public._credit(cid, p_amount, 'stall_takings', 'Stall takings withdrawal');
  select balance into cash from public.wallets where character_id = cid and user_id = uid;
  result := jsonb_build_object('withdrawn', p_amount, 'takingsLeft', st.takings_minor - p_amount,
    'cash', cash);
  insert into public.economy_request_results (character_id, request_id, operation, result)
    values (cid, p_request_id, 'stall_takings_withdrawal', result);
  return result || jsonb_build_object('duplicate', false);
end
$$;

create or replace function public.get_my_stall_overview()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  uid uuid := auth.uid();
  cid uuid;
  st public.player_stalls%rowtype;
  lease_on boolean;
  today_start timestamptz;
  sales_today record;
  stock_rows jsonb;
  salesmen_rows jsonb;
begin
  if uid is null or not exists (
    select 1 from auth.users account where account.id = uid and not coalesce(account.is_anonymous, false)
  ) then raise exception 'REGISTERED_ACCOUNT_REQUIRED'; end if;
  select id into cid from public.characters where user_id = uid;
  if cid is null then raise exception 'CREATE_CHARACTER_FIRST'; end if;
  select * into st from public.player_stalls where user_id = uid;
  if not found then return jsonb_build_object('hasStall', false); end if;
  perform public._settle_stall_sales(st.id);
  select * into st from public.player_stalls where id = st.id;
  lease_on := public._market_stall_active(st.character_id, now());
  today_start := date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos';

  select coalesce(sum(quantity), 0) as units, coalesce(sum(amount_minor), 0) as amount
    into sales_today
    from public.stall_sales where stall_id = st.id and sold_at >= today_start;

  select coalesce(jsonb_agg(jsonb_build_object(
    'itemId', item.id, 'name', item.name, 'quantity', si.quantity,
    'priceMinor', si.price_minor, 'referencePriceMinor', si.reference_buy_price
  ) order by item.name), '[]'::jsonb)
  into stock_rows
  from public.stall_items si join public.inventory_items item on item.id = si.item_id
  where si.stall_id = st.id and si.quantity > 0;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', sm.id, 'name', sm.name, 'wageMinor', sm.wage_minor,
    'arrearsMinor', sm.arrears_minor, 'nextWageDue', sm.next_wage_due,
    'active', sm.arrears_minor = 0
  ) order by sm.hired_at), '[]'::jsonb)
  into salesmen_rows
  from public.stall_salesmen sm where sm.stall_id = st.id;

  return jsonb_build_object(
    'hasStall', true,
    'id', st.id, 'name', st.name, 'category', st.stall_category,
    'ownerOpen', st.is_open,
    'leaseActive', lease_on,
    'isOpen', st.is_open and lease_on and not public._stall_closed_hour(now()),
    'closedHours', 'midnight to 07:00 Lagos time',
    'takingsMinor', st.takings_minor,
    'salesToday', jsonb_build_object('units', sales_today.units, 'amountMinor', sales_today.amount),
    'stock', stock_rows,
    'salesmen', salesmen_rows
  );
end
$$;

create or replace function public.purchase_player_stall_item(
  p_request_id uuid,
  p_stall_item_id uuid,
  p_quantity integer
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  uid uuid := auth.uid();
  buyer_id uuid;
  seller_id uuid;
  seller_user_id uuid;
  stall_id uuid;
  v_stock public.stall_items%rowtype;
  item public.inventory_items%rowtype;
  buyer_wallet public.wallets%rowtype;
  owned public.player_inventory%rowtype;
  cached jsonb;
  operation text;
  total bigint;
  result jsonb;
begin
  if uid is null or not exists (
    select 1 from auth.users account where account.id = uid and not coalesce(account.is_anonymous, false)
  ) then raise exception 'REGISTERED_ACCOUNT_REQUIRED'; end if;
  if p_request_id is null or p_stall_item_id is null
    or p_quantity is null or p_quantity not between 1 and 20 then raise exception 'INVALID_PURCHASE'; end if;
  select character.id into buyer_id from public.characters character where character.user_id = uid;
  if buyer_id is null then raise exception 'CHARACTER_REQUIRED'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(buyer_id::text || p_request_id::text, 0));
  select receipt.operation, receipt.result into operation, cached
    from public.economy_request_results receipt
    where receipt.character_id = buyer_id and receipt.request_id = p_request_id;
  if found then
    if operation <> 'player_stall_purchase'
      or cached->>'stallItemId' <> p_stall_item_id::text
      or (cached->>'quantity')::integer <> p_quantity then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
    return cached || jsonb_build_object('duplicate', true);
  end if;

  select stall.id, stall.character_id, stall.user_id into stall_id, seller_id, seller_user_id
    from public.stall_items stock
    join public.player_stalls stall on stall.id = stock.stall_id
    where stock.id = p_stall_item_id and stall.is_open
      and not public._stall_closed_hour(statement_timestamp())
      and public._market_stall_active(stall.character_id, statement_timestamp());
  if not found then raise exception 'STALL_STOCK_UNAVAILABLE'; end if;
  if seller_id = buyer_id or seller_user_id = uid then raise exception 'CANNOT_BUY_OWN_STOCK'; end if;

  perform public._settle_stall_sales(stall_id);
  perform character.id from public.characters character
    where character.id in (buyer_id, seller_id) order by character.id for update;
  select item_stock.* into v_stock
    from public.stall_items item_stock
    where item_stock.id = p_stall_item_id and item_stock.quantity >= p_quantity
    for update of item_stock;
  if not found then raise exception 'STALL_STOCK_UNAVAILABLE'; end if;
  select * into item from public.inventory_items where id = v_stock.item_id;
  if not found then raise exception 'STALL_ITEM_NOT_FOUND'; end if;
  if v_stock.price_minor::numeric * p_quantity::numeric > 9223372036854775807 then
    raise exception 'PURCHASE_TOTAL_TOO_LARGE';
  end if;
  total := (v_stock.price_minor::numeric * p_quantity::numeric)::bigint;
  select w.* into buyer_wallet from public.wallets w where w.character_id = buyer_id and w.user_id = uid for update;
  if buyer_wallet.id is null or buyer_wallet.balance < total then raise exception 'INSUFFICIENT_FUNDS'; end if;
  select * into owned from public.player_inventory
    where character_id = buyer_id and item_id = item.id for update;
  if found and owned.quantity + p_quantity > item.max_stack then raise exception 'INVENTORY_STACK_FULL'; end if;

  update public.wallets set balance = balance - total, total_expenses = total_expenses + total, updated_at = now()
    where id = buyer_wallet.id returning * into buyer_wallet;
  update public.player_stalls set takings_minor = takings_minor + total where id = stall_id;
  insert into public.player_inventory (user_id, character_id, item_id, quantity)
    values (uid, buyer_id, item.id, p_quantity)
    on conflict (character_id, item_id) do update
      set quantity = public.player_inventory.quantity + excluded.quantity;
  update public.stall_items set quantity = quantity - p_quantity, updated_at = now()
    where id = v_stock.id returning * into v_stock;
  insert into public.stall_sales (stall_id, item_id, buyer_kind, quantity, amount_minor, sold_at)
    values (stall_id, item.id, 'player', p_quantity, total, statement_timestamp());
  insert into public.transactions (
    user_id, wallet_id, character_id, amount, kind, category, description,
    transaction_type, account, source, destination, balance_after, metadata
  ) values (
    uid, buyer_wallet.id, buyer_id, total, 'expense', 'player_stall_purchase',
    'Bought ' || item.name || ' x' || p_quantity, 'purchase', 'cash', 'wallet', 'player_stall',
    buyer_wallet.balance,
    jsonb_build_object('stall_item_id', v_stock.id, 'seller_character_id', seller_id,
      'request_id', p_request_id)
  );
  result := jsonb_build_object('stallItemId', v_stock.id, 'itemId', item.id, 'itemName', item.name,
    'quantity', p_quantity, 'totalMinor', total, 'buyerBalance', buyer_wallet.balance,
    'remainingStock', v_stock.quantity);
  insert into public.economy_request_results (character_id, request_id, operation, result)
    values (buyer_id, p_request_id, 'player_stall_purchase', result);
  return result || jsonb_build_object('duplicate', false);
end
$$;

-- Passive stall income is retired: sales are the only income.
revoke execute on function public.claim_stall_income(uuid) from authenticated;
revoke execute on function public.get_stall_income() from authenticated;

revoke all on function public._stall_closed_hour(timestamptz) from public, anon;
revoke all on function public._pay_stall_wages(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public._settle_stall_sales(uuid) from public, anon, authenticated;
revoke all on function public.stock_stall_from_market(uuid, integer, bigint, uuid) from public, anon;
revoke all on function public.hire_stall_salesman(text) from public, anon;
revoke all on function public.dismiss_stall_salesman(uuid) from public, anon;
revoke all on function public.withdraw_stall_takings(bigint, uuid) from public, anon;
revoke all on function public.get_my_stall_overview() from public, anon;
grant execute on function public.stock_stall_from_market(uuid, integer, bigint, uuid) to authenticated;
grant execute on function public.hire_stall_salesman(text) to authenticated;
grant execute on function public.dismiss_stall_salesman(uuid) to authenticated;
grant execute on function public.withdraw_stall_takings(bigint, uuid) to authenticated;
grant execute on function public.get_my_stall_overview() to authenticated;
