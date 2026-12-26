-- Stall supply: suppliers sell goods to stall owners in two modes.
--   individual: paid at retail price, goes straight into the player's inventory.
--   bulk: at least 30 pieces at the bulk price plus a 5% delivery fee. The van
--         delivers after 3 to 5 real hours into the player's market stock.
-- Opening hours use the shared world clock (Africa/Lagos), like the shops do.

create or replace function public._supplier_open(p_open smallint, p_close smallint)
returns boolean
language sql
stable
set search_path to 'public'
as $$
  select case
    when p_open = p_close then true
    when p_open < p_close then (public.world_clock()->>'hour')::int >= p_open
      and (public.world_clock()->>'hour')::int < p_close
    else (public.world_clock()->>'hour')::int >= p_open
      or (public.world_clock()->>'hour')::int < p_close
  end
$$;

create table if not exists public.stall_suppliers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  location_id uuid not null references public.locations(id),
  stall_category text not null references public.stall_categories(id),
  open_hour smallint not null check (open_hour between 0 and 23),
  close_hour smallint not null check (close_hour between 0 and 23),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.stall_supplier_goods (
  supplier_id uuid not null references public.stall_suppliers(id) on delete cascade,
  item_id uuid not null references public.inventory_items(id),
  retail_price bigint not null check (retail_price > 0),
  bulk_price bigint not null check (bulk_price > 0 and bulk_price <= retail_price),
  stock integer not null default 0 check (stock >= 0),
  updated_at timestamptz not null default now(),
  primary key (supplier_id, item_id)
);

create table if not exists public.stall_supply_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  character_id uuid not null references public.characters(id) on delete cascade,
  supplier_id uuid not null references public.stall_suppliers(id),
  item_id uuid not null references public.inventory_items(id),
  mode text not null check (mode in ('individual', 'bulk')),
  quantity integer not null check (quantity > 0),
  unit_price bigint not null check (unit_price > 0),
  goods_minor bigint not null check (goods_minor >= 0),
  fee_minor bigint not null default 0 check (fee_minor >= 0),
  total_minor bigint not null check (total_minor >= 0),
  status text not null check (status in ('in_transit', 'delivered')),
  arrive_at timestamptz not null,
  delivered_at timestamptz,
  request_id uuid not null,
  created_at timestamptz not null default now(),
  unique (character_id, request_id)
);

create index if not exists stall_supply_orders_transit_idx
  on public.stall_supply_orders (character_id, arrive_at)
  where status = 'in_transit';

create table if not exists public.player_market_stock (
  user_id uuid not null,
  character_id uuid not null references public.characters(id) on delete cascade,
  item_id uuid not null references public.inventory_items(id),
  quantity integer not null default 0 check (quantity >= 0),
  updated_at timestamptz not null default now(),
  primary key (character_id, item_id)
);

alter table public.stall_suppliers enable row level security;
alter table public.stall_supplier_goods enable row level security;
alter table public.stall_supply_orders enable row level security;
alter table public.player_market_stock enable row level security;

create policy stall_suppliers_read on public.stall_suppliers
  for select to authenticated using (true);
create policy stall_supplier_goods_read on public.stall_supplier_goods
  for select to authenticated using (true);
create policy stall_supply_orders_own_read on public.stall_supply_orders
  for select to authenticated using (user_id = auth.uid());
create policy player_market_stock_own_read on public.player_market_stock
  for select to authenticated using (user_id = auth.uid());

revoke all on public.stall_suppliers, public.stall_supplier_goods,
  public.stall_supply_orders, public.player_market_stock from anon;

-- Moves finished van deliveries into the market stock. Called by every RPC that reads or uses it.
create or replace function public._receive_stall_deliveries(p_character_id uuid)
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  delivered_order record;
  moved integer := 0;
begin
  for delivered_order in
    with arrived as (
      update public.stall_supply_orders
        set status = 'delivered', delivered_at = now()
        where character_id = p_character_id and status = 'in_transit' and arrive_at <= now()
        returning user_id, item_id, quantity
    )
    select * from arrived
  loop
    insert into public.player_market_stock (user_id, character_id, item_id, quantity)
      values (delivered_order.user_id, p_character_id, delivered_order.item_id, delivered_order.quantity)
      on conflict (character_id, item_id) do update
        set quantity = public.player_market_stock.quantity + excluded.quantity, updated_at = now();
    moved := moved + 1;
  end loop;
  return moved;
end
$$;

create or replace function public.buy_stall_supply(
  p_supplier_id uuid,
  p_item_id uuid,
  p_mode text,
  p_quantity integer,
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
  sup public.stall_suppliers%rowtype;
  good public.stall_supplier_goods%rowtype;
  item public.inventory_items%rowtype;
  w public.wallets%rowtype;
  owned public.player_inventory%rowtype;
  player_location uuid;
  goods bigint;
  fee bigint := 0;
  total bigint;
  arrive timestamptz;
  order_id uuid;
  cached jsonb;
  operation text;
  result jsonb;
begin
  if uid is null or not exists (
    select 1 from auth.users account where account.id = uid and not coalesce(account.is_anonymous, false)
  ) then raise exception 'REGISTERED_ACCOUNT_REQUIRED'; end if;
  if p_request_id is null then raise exception 'REQUEST_ID_REQUIRED'; end if;
  if p_mode is null or p_mode not in ('individual', 'bulk') then raise exception 'INVALID_SUPPLY_MODE'; end if;
  if p_quantity is null or p_quantity < 1 then raise exception 'INVALID_QUANTITY'; end if;
  if p_mode = 'bulk' and (p_quantity < 30 or p_quantity > 500) then raise exception 'BULK_QUANTITY_OUT_OF_RANGE'; end if;
  if p_mode = 'individual' and p_quantity > 99 then raise exception 'INVALID_QUANTITY'; end if;

  select id into cid from public.characters where user_id = uid;
  if cid is null then raise exception 'CREATE_CHARACTER_FIRST'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(cid::text || p_request_id::text, 0));

  select receipt.operation, receipt.result into operation, cached
    from public.economy_request_results receipt
    where receipt.character_id = cid and receipt.request_id = p_request_id;
  if found then
    if operation <> 'stall_supply' then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
    return cached || jsonb_build_object('duplicate', true);
  end if;

  perform 1 from public.characters where id = cid for update;
  select current_location_id into player_location from public.characters where id = cid;

  select * into sup from public.stall_suppliers where id = p_supplier_id and is_active;
  if not found then raise exception 'SUPPLIER_UNAVAILABLE'; end if;
  if not public._supplier_open(sup.open_hour, sup.close_hour) then raise exception 'SUPPLIER_CLOSED'; end if;
  if player_location is distinct from sup.location_id then raise exception 'TRAVEL_TO_SUPPLIER_FIRST'; end if;

  select * into good from public.stall_supplier_goods
    where supplier_id = sup.id and item_id = p_item_id for update;
  if not found or good.stock < p_quantity then raise exception 'SUPPLY_STOCK_UNAVAILABLE'; end if;

  select * into item from public.inventory_items where id = p_item_id;
  if not found then raise exception 'ITEM_NOT_FOUND'; end if;

  if p_mode = 'individual' then
    if not item.stackable and p_quantity <> 1 then raise exception 'ITEM_ONE_AT_A_TIME'; end if;
    if p_quantity > item.max_stack then raise exception 'QUANTITY_OVER_STACK'; end if;
    goods := good.retail_price * p_quantity;
  else
    goods := good.bulk_price * p_quantity;
    fee := ceil(goods * 0.05)::bigint;
  end if;
  total := goods + fee;

  select * into w from public.wallets where character_id = cid and user_id = uid for update;
  if not found or w.balance < total then raise exception 'INSUFFICIENT_FUNDS'; end if;

  if p_mode = 'individual' then
    select * into owned from public.player_inventory
      where character_id = cid and item_id = item.id for update;
    if found and owned.quantity + p_quantity > item.max_stack then raise exception 'INVENTORY_STACK_FULL'; end if;
    arrive := now();
  else
    arrive := now() + make_interval(mins => (180 + floor(random() * 121))::int);
  end if;

  update public.wallets set balance = balance - total, total_expenses = total_expenses + total, updated_at = now()
    where id = w.id returning * into w;
  update public.stall_supplier_goods set stock = stock - p_quantity, updated_at = now()
    where supplier_id = sup.id and item_id = item.id;

  if p_mode = 'individual' then
    insert into public.player_inventory (user_id, character_id, item_id, quantity)
      values (uid, cid, item.id, p_quantity)
      on conflict (character_id, item_id) do update
        set quantity = public.player_inventory.quantity + excluded.quantity;
  end if;

  insert into public.stall_supply_orders (
    user_id, character_id, supplier_id, item_id, mode, quantity, unit_price,
    goods_minor, fee_minor, total_minor, status, arrive_at, delivered_at, request_id
  ) values (
    uid, cid, sup.id, item.id, p_mode, p_quantity,
    case when p_mode = 'bulk' then good.bulk_price else good.retail_price end,
    goods, fee, total,
    case when p_mode = 'bulk' then 'in_transit' else 'delivered' end,
    arrive, case when p_mode = 'individual' then now() end, p_request_id
  ) returning id into order_id;

  insert into public.transactions (
    user_id, wallet_id, character_id, amount, kind, category, description,
    transaction_type, account, source, destination, balance_after, metadata
  ) values (
    uid, w.id, cid, total, 'expense', 'stall_supply',
    'Stall supply: ' || item.name || ' x' || p_quantity || ' (' || p_mode || ')',
    'purchase', 'cash', 'wallet', sup.slug, w.balance,
    jsonb_build_object('supplier_id', sup.id, 'item_id', item.id, 'mode', p_mode,
      'quantity', p_quantity, 'fee_minor', fee, 'request_id', p_request_id)
  );

  result := jsonb_build_object(
    'orderId', order_id, 'mode', p_mode, 'item', item.name, 'quantity', p_quantity,
    'goodsMinor', goods, 'feeMinor', fee, 'totalMinor', total, 'cash', w.balance,
    'status', case when p_mode = 'bulk' then 'in_transit' else 'delivered' end,
    'arriveAt', arrive
  );
  insert into public.economy_request_results (character_id, request_id, operation, result)
    values (cid, p_request_id, 'stall_supply', result);
  return result || jsonb_build_object('duplicate', false);
end
$$;

create or replace function public.list_stall_suppliers(p_category text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  uid uuid := auth.uid();
  cid uuid;
  result jsonb;
begin
  if uid is null or not exists (
    select 1 from auth.users account where account.id = uid and not coalesce(account.is_anonymous, false)
  ) then raise exception 'REGISTERED_ACCOUNT_REQUIRED'; end if;
  select id into cid from public.characters where user_id = uid;
  if cid is null then raise exception 'CREATE_CHARACTER_FIRST'; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', sup.id, 'slug', sup.slug, 'name', sup.name, 'category', sup.stall_category,
    'locationId', sup.location_id, 'openHour', sup.open_hour, 'closeHour', sup.close_hour,
    'isOpen', public._supplier_open(sup.open_hour, sup.close_hour),
    'atLocation', (select current_location_id from public.characters where id = cid) = sup.location_id,
    'goods', (select coalesce(jsonb_agg(jsonb_build_object(
        'itemId', item.id, 'name', item.name, 'retailPrice', good.retail_price,
        'bulkPrice', good.bulk_price, 'stock', good.stock, 'stackable', item.stackable,
        'maxStack', item.max_stack)
        order by item.name), '[]'::jsonb)
      from public.stall_supplier_goods good
      join public.inventory_items item on item.id = good.item_id
      where good.supplier_id = sup.id and good.stock > 0)
  ) order by sup.name), '[]'::jsonb)
  into result
  from public.stall_suppliers sup
  where sup.is_active and (p_category is null or sup.stall_category = p_category);
  return result;
end
$$;

create or replace function public.get_my_market_stock()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  uid uuid := auth.uid();
  cid uuid;
  stock_rows jsonb;
  transit_rows jsonb;
begin
  if uid is null or not exists (
    select 1 from auth.users account where account.id = uid and not coalesce(account.is_anonymous, false)
  ) then raise exception 'REGISTERED_ACCOUNT_REQUIRED'; end if;
  select id into cid from public.characters where user_id = uid;
  if cid is null then raise exception 'CREATE_CHARACTER_FIRST'; end if;
  perform public._receive_stall_deliveries(cid);

  select coalesce(jsonb_agg(jsonb_build_object(
    'itemId', item.id, 'name', item.name, 'quantity', held.quantity, 'stackable', item.stackable
  ) order by item.name), '[]'::jsonb)
  into stock_rows
  from public.player_market_stock held
  join public.inventory_items item on item.id = held.item_id
  where held.character_id = cid and held.quantity > 0;

  select coalesce(jsonb_agg(jsonb_build_object(
    'orderId', ord.id, 'name', item.name, 'quantity', ord.quantity,
    'arriveAt', ord.arrive_at
  ) order by ord.arrive_at), '[]'::jsonb)
  into transit_rows
  from public.stall_supply_orders ord
  join public.inventory_items item on item.id = ord.item_id
  where ord.character_id = cid and ord.status = 'in_transit';

  return jsonb_build_object('stock', stock_rows, 'inTransit', transit_rows);
end
$$;

revoke all on function public._supplier_open(smallint, smallint) from public, anon;
revoke all on function public._receive_stall_deliveries(uuid) from public, anon, authenticated;
revoke all on function public.buy_stall_supply(uuid, uuid, text, integer, uuid) from public, anon;
revoke all on function public.list_stall_suppliers(text) from public, anon;
revoke all on function public.get_my_market_stock() from public, anon;
grant execute on function public.buy_stall_supply(uuid, uuid, text, integer, uuid) to authenticated;
grant execute on function public.list_stall_suppliers(text) to authenticated;
grant execute on function public.get_my_market_stock() to authenticated;

-- Starter suppliers, placed at existing Oja-Oba locations.
insert into public.stall_suppliers (slug, name, location_id, stall_category, open_hour, close_hour)
select v.slug, v.name, l.id, v.category, 8, 20
from (values
  ('oja-oba-electronics-depot', 'Oja-Oba Electronics Depot', 'oja-oba', 'phones'),
  ('oja-oba-drinks-depot', 'Oja-Oba Drinks Depot', 'oja-oba', 'hospitality'),
  ('oja-oba-fabric-mill', 'Oja-Oba Fabric Mill', 'oja-oba', 'fabrics')
) as v(slug, name, location_slug, category)
join public.locations l on l.slug = v.location_slug
on conflict (slug) do nothing;

insert into public.stall_supplier_goods (supplier_id, item_id, retail_price, bulk_price, stock)
select sup.id, item.id, v.retail, v.bulk, v.stock
from (values
  ('oja-oba-electronics-depot', 'phone', 30000, 27000, 120),
  ('oja-oba-drinks-depot', 'water_bottle', 600, 520, 600),
  ('oja-oba-drinks-depot', 'insulated_flask', 1800, 1600, 150),
  ('oja-oba-fabric-mill', 'adire_cotton', 500, 420, 800),
  ('oja-oba-fabric-mill', 'adire_indigo_dye', 200, 170, 800)
) as v(supplier_slug, item_slug, retail, bulk, stock)
join public.stall_suppliers sup on sup.slug = v.supplier_slug
join public.inventory_items item on item.slug = v.item_slug
on conflict (supplier_id, item_id) do nothing;
