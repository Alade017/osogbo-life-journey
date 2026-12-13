-- Cooking ingredients bought at market go to the kitchen in food_stock, not the bag.
begin;

-- 1. Which items are cooking ingredients, and how long they keep in the kitchen (null = keeps).
create table if not exists public.food_ingredient_storage (
  item_slug text primary key references public.inventory_items(slug),
  shelf_days integer check (shelf_days is null or shelf_days > 0)
);
alter table public.food_ingredient_storage enable row level security;
drop policy if exists food_ingredient_storage_read on public.food_ingredient_storage;
create policy food_ingredient_storage_read on public.food_ingredient_storage
  for select to authenticated using (true);
revoke all on public.food_ingredient_storage from public, anon;
revoke insert, update, delete on public.food_ingredient_storage from authenticated;
grant select on public.food_ingredient_storage to authenticated;
grant all on public.food_ingredient_storage to service_role;

-- Every ingredient used by a recipe. Fresh items keep 3 days; everything else keeps.
insert into public.food_ingredient_storage (item_slug, shelf_days) values
  ('bay-leaf', null), ('beans', null), ('beef', 3), ('bitter-leaf', 3), ('bread', 3),
  ('chicken', 3), ('cowpea', null), ('curry-powder', null), ('efo', 3), ('eggs', 3),
  ('egusi', null), ('ewedu', 3), ('garri', null), ('green-pepper', 3), ('ground-crayfish', null),
  ('groundnut', null), ('iru', null), ('maize', null), ('milk', 3), ('nutmeg', null),
  ('ofada-rice', null), ('onions', 3), ('palm-oil', null), ('plantain', 3), ('rice', null),
  ('salt', null), ('scotch-pepper', 3), ('seasoning-cubes', null), ('smoked-fish', null),
  ('stockfish', null), ('sugar', null), ('tea-leaves', null), ('thyme', null), ('tomatoes', 3),
  ('vegetable-oil', null), ('wheat-flour', null), ('yam', null), ('yam-flour', null),
  ('fish', 3), ('fresh_catfish', 3)
on conflict (item_slug) do update set shelf_days = excluded.shelf_days;

-- 2. Purchases: ingredients go to the kitchen; all other items go to the bag as before.
create or replace function public.purchase_shop_item(p_shop_item_id uuid, p_quantity integer, p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare uid uuid:=auth.uid(); cid uuid:=public._my_character_id(); c public.characters%rowtype;
  w public.wallets%rowtype; offer public.shop_items%rowtype; shop public.shops%rowtype;
  item public.inventory_items%rowtype; owned public.player_inventory%rowtype;
  price bigint; total bigint; cash_after bigint; result jsonb;
  haggle public.shop_haggle_offers%rowtype; haggle_found boolean:=false;
  shelf public.food_ingredient_storage%rowtype; is_ingredient boolean:=false;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null then raise exception 'Purchase request ID is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(cid::text||p_request_id::text,0));
  select er.result into result from public.economy_request_results er
    where er.character_id=cid and er.request_id=p_request_id and er.operation='shop_purchase';
  if found then return result; end if;
  if p_quantity is null or p_quantity<1 or p_quantity>99 then raise exception 'Choose a quantity from 1 to 99'; end if;
  select * into c from public.characters where id=cid and user_id=uid for update;
  if not found then raise exception 'Character not found'; end if;
  select * into offer from public.shop_items where id=p_shop_item_id and is_available for update;
  if not found then raise exception 'This item is no longer available'; end if;
  perform public._validate_shop_minimum(offer,p_quantity);
  select * into shop from public.shops where id=offer.shop_id;
  if not found or not public._economy_shop_is_open(shop,(public.world_clock()->>'hour')::int) then raise exception 'This shop is closed'; end if;
  if c.current_location_id is distinct from shop.location_id then raise exception 'Travel to this shop before purchasing'; end if;
  select * into item from public.inventory_items where id=offer.item_id;
  if not found then raise exception 'Item not found'; end if;
  price:=coalesce(offer.buy_price,item.buy_price);
  if price is null or price<=0 then raise exception 'This item is not for sale'; end if;
  -- An open, successful haggle quote applies once, to this purchase.
  select * into haggle from public.shop_haggle_offers h
    where h.character_id=cid and h.shop_item_id=offer.id and h.used_at is null
      and h.expires_at>now() and h.discount_pct>0
    order by h.created_at desc limit 1 for update;
  haggle_found:=found;
  if haggle_found then
    price:=floor(price*(100-haggle.discount_pct)/100.0)::bigint;
  end if;
  if not item.stackable and p_quantity<>1 then raise exception 'This item can only be purchased one at a time'; end if;
  if p_quantity>item.max_stack then raise exception 'That quantity exceeds the item stack limit'; end if;
  if offer.stock is not null and offer.stock<p_quantity then raise exception 'Not enough stock'; end if;
  total:=price*p_quantity;
  select * into w from public.wallets where character_id=cid and user_id=uid for update;
  if not found or w.balance<total then raise exception 'Insufficient cash'; end if;
  select * into shelf from public.food_ingredient_storage where item_slug=item.slug;
  is_ingredient:=found;
  if not is_ingredient then
    select * into owned from public.player_inventory where character_id=cid and item_id=item.id for update;
    if found and owned.quantity+p_quantity>item.max_stack then raise exception 'Your inventory stack is full'; end if;
  end if;
  cash_after:=w.balance-total;
  update public.wallets set balance=cash_after,total_expenses=total_expenses+total where id=w.id;
  if is_ingredient then
    insert into public.food_stock(character_id,item_id,storage_location,quantity,expires_at)
      values(cid,item.id,'kitchen',p_quantity,
        case when shelf.shelf_days is null then null else now()+make_interval(days=>shelf.shelf_days) end);
  else
    insert into public.player_inventory(user_id,character_id,item_id,quantity) values(uid,cid,item.id,p_quantity)
      on conflict(character_id,item_id) do update set quantity=public.player_inventory.quantity+excluded.quantity;
  end if;
  if offer.stock is not null then update public.shop_items set stock=stock-p_quantity where id=offer.id; end if;
  if haggle_found then
    update public.shop_haggle_offers set used_at=now() where id=haggle.id;
  end if;
  insert into public.transactions(user_id,wallet_id,character_id,amount,kind,category,description,
    transaction_type,account,source,destination,balance_after,metadata)
  values(uid,w.id,cid,total,'expense','purchase','Bought '||item.name||' x'||p_quantity,'purchase','cash',
    shop.name,'inventory',cash_after,jsonb_build_object('shop_id',shop.id,'shop_item_id',offer.id,
    'item_id',item.id,'quantity',p_quantity,'unit_price',price,'request_id',p_request_id,
    'minimum_quantity',offer.minimum_quantity,'haggle_discount_pct',coalesce(haggle.discount_pct,0)));
  perform public._advance_character_game_time(cid,greatest(2,p_quantity*2));
  result:=jsonb_build_object('item',item.name,'quantity',p_quantity,'unit_price',price,'total',total,
    'cash',cash_after,'minimum_quantity',offer.minimum_quantity,
    'haggle_discount_pct',coalesce(haggle.discount_pct,0),
    'storage',case when is_ingredient then 'kitchen' else 'inventory' end);
  insert into public.economy_request_results(character_id,request_id,operation,result)
    values(cid,p_request_id,'shop_purchase',result);
  return result;
end $function$;

-- 3. One-time move of ingredients already in the bag into the kitchen (no-op if none).
insert into public.food_stock (character_id, item_id, storage_location, quantity, expires_at)
select pi.character_id, pi.item_id, 'kitchen', pi.quantity,
  case when s.shelf_days is null then null else now() + make_interval(days => s.shelf_days) end
from public.player_inventory pi
join public.inventory_items i on i.id = pi.item_id
join public.food_ingredient_storage s on s.item_slug = i.slug;

delete from public.player_inventory pi
using public.inventory_items i, public.food_ingredient_storage s
where i.id = pi.item_id and s.item_slug = i.slug;

commit;
