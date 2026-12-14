-- Move food between kitchen storage and a placed fridge without changing expiry.
begin;

create or replace function public.transfer_food_stock(
  p_stock_id uuid,
  p_target_location text,
  p_quantity integer,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  player public.characters%rowtype;
  stock public.food_stock%rowtype;
  item public.inventory_items%rowtype;
  result jsonb;
  source_location text;
  home_id uuid;
begin
  if uid is null or cid is null then
    raise exception 'Sign in and create a character first';
  end if;
  if p_request_id is null then raise exception 'A transfer request ID is required'; end if;
  if p_stock_id is null then raise exception 'Choose a food item to move'; end if;
  if p_target_location is null or p_target_location not in ('fridge', 'kitchen') then
    raise exception 'Choose fridge or kitchen storage';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 99 then
    raise exception 'Choose a quantity from 1 to 99';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(cid::text || p_request_id::text, 0));
  select er.result into result
  from public.economy_request_results er
  where er.character_id = cid
    and er.request_id = p_request_id
    and er.operation = 'transfer_food_stock';
  if found then return result; end if;

  select * into player
  from public.characters
  where id = cid and user_id = uid
  for update;
  if not found then raise exception 'Character not found'; end if;

  if player.inside_home_property_id is null then
    raise exception 'Enter a home with a placed fridge to manage food storage';
  end if;

  select h.id into home_id
  from public.player_houses h
  join public.house_placements hp on hp.player_house_id = h.id
  where h.player_id = uid
    and h.player_property_id = player.inside_home_property_id
    and h.status = 'active'
    and hp.item_id = 'fridge'
  limit 1
  for share of h, hp;
  if not found then
    raise exception 'Enter an active home with a placed fridge to manage food storage';
  end if;

  select * into stock
  from public.food_stock fs
  where fs.id = p_stock_id and fs.character_id = cid
  for update;
  if not found then raise exception 'That food item is no longer available'; end if;

  source_location := stock.storage_location;
  if source_location not in ('fridge', 'kitchen') then
    raise exception 'That item cannot be moved between home storage locations';
  end if;
  if source_location = p_target_location then
    raise exception 'That item is already in this storage location';
  end if;
  if stock.quantity < p_quantity then raise exception 'Not enough quantity to move'; end if;
  if stock.expires_at is not null and stock.expires_at <= now() then
    raise exception 'Expired food cannot be moved';
  end if;

  select * into item from public.inventory_items where id = stock.item_id;
  if not found then raise exception 'Food item not found'; end if;

  if stock.quantity = p_quantity then
    update public.food_stock
    set storage_location = p_target_location
    where id = stock.id;
  else
    update public.food_stock
    set quantity = quantity - p_quantity
    where id = stock.id;

    insert into public.food_stock (
      character_id, item_id, storage_location, quantity, expires_at
    ) values (
      cid, stock.item_id, p_target_location, p_quantity, stock.expires_at
    );
  end if;

  result := jsonb_build_object(
    'item', item.name,
    'quantity', p_quantity,
    'from', source_location,
    'to', p_target_location,
    'expires_at', stock.expires_at
  );
  insert into public.economy_request_results (
    character_id, request_id, operation, result
  ) values (
    cid, p_request_id, 'transfer_food_stock', result
  );
  return result;
end
$$;

revoke all on function public.transfer_food_stock(uuid, text, integer, uuid) from public, anon;
grant execute on function public.transfer_food_stock(uuid, text, integer, uuid) to authenticated;

commit;
