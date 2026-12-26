-- Depots sell in bulk only (30 to 500 pieces). Only goods for the player's stall category, or goods
-- the player ordered from a depot, can go on a stall, and they go on from market stock only.
-- Taking goods off a stall returns them to market stock, not to the bag.

create or replace function public._stall_item_in_scope(p_character_id uuid, p_category text, p_item_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select exists (
    select 1
      from public.stall_supplier_goods g
      join public.stall_suppliers s on s.id = g.supplier_id
     where g.item_id = p_item_id and s.is_active and s.stall_category = p_category
  ) or exists (
    select 1 from public.stall_supply_orders o
     where o.character_id = p_character_id and o.item_id = p_item_id
  );
$function$;
revoke all on function public._stall_item_in_scope(uuid, text, uuid) from public, anon, authenticated;

create or replace function public._return_to_market_stock(p_user_id uuid, p_character_id uuid, p_item_id uuid, p_quantity integer)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if p_quantity is null or p_quantity <= 0 then return; end if;
  insert into public.player_market_stock (user_id, character_id, item_id, quantity)
    values (p_user_id, p_character_id, p_item_id, p_quantity)
  on conflict (character_id, item_id) do update
    set quantity = public.player_market_stock.quantity + excluded.quantity, updated_at = now();
end
$function$;
revoke all on function public._return_to_market_stock(uuid, uuid, uuid, integer) from public, anon, authenticated;

-- Depot purchases: bulk only.
create or replace function public.buy_stall_supply(p_supplier_id uuid, p_item_id uuid, p_mode text, p_quantity integer, p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  uid uuid := auth.uid();
  cid uuid;
  sup public.stall_suppliers%rowtype;
  good public.stall_supplier_goods%rowtype;
  item public.inventory_items%rowtype;
  w public.wallets%rowtype;
  player_location uuid;
  goods bigint;
  fee bigint;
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
  if p_mode is distinct from 'bulk' then raise exception 'BULK_ONLY'; end if;
  if p_quantity is null or p_quantity < 30 or p_quantity > 500 then raise exception 'BULK_QUANTITY_OUT_OF_RANGE'; end if;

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

  goods := good.bulk_price * p_quantity;
  fee := ceil(goods * 0.05)::bigint;
  total := goods + fee;

  select * into w from public.wallets where character_id = cid and user_id = uid for update;
  if not found or w.balance < total then raise exception 'INSUFFICIENT_FUNDS'; end if;

  arrive := now() + make_interval(mins => (180 + floor(random() * 121))::int);

  update public.wallets set balance = balance - total, total_expenses = total_expenses + total, updated_at = now()
    where id = w.id returning * into w;
  update public.stall_supplier_goods set stock = stock - p_quantity, updated_at = now()
    where supplier_id = sup.id and item_id = item.id;

  insert into public.stall_supply_orders (
    user_id, character_id, supplier_id, item_id, mode, quantity, unit_price,
    goods_minor, fee_minor, total_minor, status, arrive_at, delivered_at, request_id
  ) values (
    uid, cid, sup.id, item.id, 'bulk', p_quantity, good.bulk_price,
    goods, fee, total, 'in_transit', arrive, null, p_request_id
  ) returning id into order_id;

  insert into public.transactions (
    user_id, wallet_id, character_id, amount, kind, category, description,
    transaction_type, account, source, destination, balance_after, metadata
  ) values (
    uid, w.id, cid, total, 'expense', 'stall_supply',
    'Stall supply: ' || item.name || ' x' || p_quantity || ' (bulk)',
    'purchase', 'cash', 'wallet', sup.slug, w.balance,
    jsonb_build_object('supplier_id', sup.id, 'item_id', item.id, 'mode', 'bulk',
      'quantity', p_quantity, 'fee_minor', fee, 'request_id', p_request_id)
  );

  result := jsonb_build_object(
    'orderId', order_id, 'mode', 'bulk', 'item', item.name, 'quantity', p_quantity,
    'goodsMinor', goods, 'feeMinor', fee, 'totalMinor', total, 'cash', w.balance,
    'status', 'in_transit', 'arriveAt', arrive
  );
  insert into public.economy_request_results (character_id, request_id, operation, result)
    values (cid, p_request_id, 'stall_supply', result);
  return result || jsonb_build_object('duplicate', false);
end
$function$;

-- Putting bulk market stock on a stall: only goods that fit the stall's category or were ordered from a depot.
create or replace function public.stock_stall_from_market(p_item_id uuid, p_quantity integer, p_price_minor bigint, p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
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
  if not public._stall_item_in_scope(cid, st.stall_category, item.id) then
    raise exception 'ITEM_NOT_FOR_YOUR_STALL';
  end if;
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

  result := jsonb_build_object('ok', true, 'action', 'add', 'id', v_stock.id, 'itemId', item.id,
    'quantity', v_stock.quantity, 'priceMinor', v_stock.price_minor);
  insert into public.economy_request_results (character_id, request_id, operation, result)
    values (cid, p_request_id, 'stall_market_stock', result);
  return result || jsonb_build_object('duplicate', false);
end
$function$;

-- Stall management. Adding goods is done by stock_stall_from_market (market stock only).
create or replace function public.manage_my_stall_stock(p_action text, p_item_id uuid, p_quantity integer default null, p_price_minor bigint default null)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  cid uuid;
  stall public.player_stalls%rowtype;
  item public.inventory_items%rowtype;
  v_stock public.stall_items%rowtype;
  held public.player_market_stock%rowtype;
  current_quantity integer;
  delta integer;
  ref_price bigint;
begin
  if uid is null or not exists (
    select 1 from auth.users account where account.id = uid and not coalesce(account.is_anonymous, false)
  ) then raise exception 'REGISTERED_ACCOUNT_REQUIRED'; end if;
  if p_action is null or p_action not in ('add', 'set_price', 'set_quantity', 'remove') or p_item_id is null then
    raise exception 'INVALID_STOCK_ACTION';
  end if;
  if p_action = 'add' then raise exception 'USE_MARKET_STOCK'; end if;
  if p_action = 'set_quantity' and (p_quantity is null or p_quantity not between 0 and 999) then
    raise exception 'INVALID_STOCK_QUANTITY';
  end if;
  select character.id into cid from public.characters character where character.user_id = uid for update;
  if cid is null then raise exception 'CHARACTER_REQUIRED'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('stall-income:' || uid::text, 0));
  select * into stall from public.player_stalls where user_id = uid and character_id = cid for update;
  if not found or not public._market_stall_active(cid, statement_timestamp()) then
    raise exception 'RENT_A_CURRENT_STALL';
  end if;

  select * into v_stock from public.stall_items where id = p_item_id and stall_id = stall.id for update;
  if not found then raise exception 'STALL_ITEM_NOT_FOUND'; end if;
  select * into item from public.inventory_items where id = v_stock.item_id for share;
  if not found then raise exception 'STALL_ITEM_NOT_FOUND'; end if;

  current_quantity := v_stock.quantity;
  if p_action = 'set_price' then
    ref_price := item.buy_price;
    if p_price_minor is null or ref_price <= 0 or p_price_minor < ref_price
      or p_price_minor::numeric > ref_price::numeric * 5 then
      raise exception 'PRICE_OUT_OF_RANGE';
    end if;
    update public.stall_items set reference_buy_price = ref_price, price_minor = p_price_minor
      where id = v_stock.id returning * into v_stock;
  elsif p_action = 'set_quantity' then
    delta := p_quantity - current_quantity;
    if delta > 0 then
      if not public._stall_item_in_scope(cid, stall.stall_category, item.id) then
        raise exception 'ITEM_NOT_FOR_YOUR_STALL';
      end if;
      select * into held from public.player_market_stock
        where character_id = cid and item_id = item.id for update;
      if not found or held.quantity < delta then raise exception 'NOT_ENOUGH_MARKET_STOCK'; end if;
      update public.player_market_stock set quantity = quantity - delta, updated_at = now()
        where character_id = cid and item_id = item.id;
    elsif delta < 0 then
      perform public._return_to_market_stock(uid, cid, item.id, -delta);
    end if;
    update public.stall_items set quantity = p_quantity, updated_at = now()
      where id = v_stock.id returning * into v_stock;
  else
    -- Take off stall: the goods go back to market stock so they can be listed again.
    perform public._return_to_market_stock(uid, cid, item.id, current_quantity);
    delete from public.stall_items where id = v_stock.id;
    return jsonb_build_object('ok', true, 'action', 'remove', 'id', v_stock.id, 'quantity', 0);
  end if;

  return jsonb_build_object('ok', true, 'action', p_action, 'id', v_stock.id,
    'itemId', v_stock.item_id, 'quantity', v_stock.quantity, 'priceMinor', v_stock.price_minor);
end
$function$;

-- Wrapper used by the app. Adding goods goes straight to stock_stall_from_market, which keeps its own idempotency.
create or replace function public.manage_my_stall_stock_request(p_action text, p_item_id uuid, p_quantity integer, p_price_minor bigint, p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  cid uuid;
  cached record;
  payload jsonb;
  result jsonb;
begin
  if uid is null then raise exception 'REGISTERED_ACCOUNT_REQUIRED'; end if;
  if p_request_id is null then raise exception 'REQUEST_ID_REQUIRED'; end if;
  select id into cid from public.characters where user_id = uid for update;
  if cid is null then raise exception 'CHARACTER_REQUIRED'; end if;

  if p_action = 'add' then
    return public.stock_stall_from_market(p_item_id, p_quantity, p_price_minor, p_request_id);
  end if;

  payload := jsonb_build_object('action', p_action, 'item_id', p_item_id, 'quantity', p_quantity, 'price_minor', p_price_minor);
  select receipt.operation, receipt.result into cached from public.economy_request_results receipt
    where receipt.character_id = cid and receipt.request_id = p_request_id;
  if found then
    if cached.operation <> 'market_stall_stock' or cached.result->'input' is distinct from payload then
      raise exception 'IDEMPOTENCY_CONFLICT';
    end if;
    return (cached.result->'result') || jsonb_build_object('duplicate', true);
  end if;
  execute 'select public.manage_my_stall_stock($1,$2,$3,$4)' into result
    using p_action, p_item_id, p_quantity, p_price_minor;
  insert into public.economy_request_results (character_id, request_id, operation, result)
    values (cid, p_request_id, 'market_stall_stock', jsonb_build_object('input', payload, 'result', result));
  return result || jsonb_build_object('duplicate', false);
end
$function$;

-- Market stock list: adds the reference buy price so the app can show the allowed price range.
create or replace function public.get_my_market_stock()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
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
    'itemId', item.id, 'name', item.name, 'quantity', held.quantity, 'stackable', item.stackable,
    'referenceBuyPrice', item.buy_price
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
$function$;
