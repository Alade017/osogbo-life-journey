-- Extend the existing food transfer workflow with deep-freezer preservation.
-- Frozen batches keep their remaining shelf life; thawing resumes that exact duration.
begin;

alter table public.food_stock
  drop constraint if exists food_stock_storage_location_check;

alter table public.food_stock
  add constraint food_stock_storage_location_check
  check (storage_location = any (array['kitchen'::text, 'fridge'::text, 'freezer'::text]));

alter table public.food_stock
  add column if not exists frozen_remaining_seconds integer;

alter table public.food_stock
  add constraint food_stock_frozen_remaining_seconds_check
  check (
    frozen_remaining_seconds is null
    or (storage_location = 'freezer' and frozen_remaining_seconds > 0)
  );

alter table public.food_stock
  add constraint food_stock_frozen_expiry_check
  check (storage_location <> 'freezer' or expires_at is null);

create or replace function public.transfer_food_stock(
  p_stock_id uuid,
  p_target_location text,
  p_quantity integer,
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  player public.characters%rowtype;
  stock public.food_stock%rowtype;
  item public.inventory_items%rowtype;
  result jsonb;
  source_location text;
  required_fixture text;
  home_id uuid;
  remaining_seconds integer;
  next_expiry timestamptz;
begin
  if uid is null or cid is null then
    raise exception 'Sign in and create a character first';
  end if;
  if p_request_id is null then raise exception 'A transfer request ID is required'; end if;
  if p_stock_id is null then raise exception 'Choose a food item to move'; end if;
  if p_target_location is null or p_target_location not in ('fridge', 'kitchen', 'freezer') then
    raise exception 'Choose fridge, kitchen or freezer storage';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 99 then
    raise exception 'Choose a quantity from 1 to 99';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(cid::text || p_request_id::text, 0)
  );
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

  select * into stock
  from public.food_stock fs
  where fs.id = p_stock_id and fs.character_id = cid
  for update;
  if not found then raise exception 'That food item is no longer available'; end if;

  source_location := stock.storage_location;
  if source_location not in ('fridge', 'kitchen', 'freezer') then
    raise exception 'That item cannot be moved between home storage locations';
  end if;
  if source_location = p_target_location then
    raise exception 'That item is already in this storage location';
  end if;
  if stock.quantity < p_quantity then raise exception 'Not enough quantity to move'; end if;

  -- A freezer must exist for either freezing or thawing. Normal fridge/kitchen
  -- transfers continue to require a placed fridge, matching the existing contract.
  required_fixture := case
    when source_location = 'freezer' or p_target_location = 'freezer' then 'deep-freezer'
    else 'fridge'
  end;

  if player.inside_home_property_id is null then
    raise exception 'Enter your home to manage food storage';
  end if;

  select h.id into home_id
  from public.player_houses h
  join public.house_placements hp on hp.player_house_id = h.id
  where h.player_id = uid
    and h.player_property_id = player.inside_home_property_id
    and h.status = 'active'
    and hp.item_id = required_fixture
  limit 1
  for share of h, hp;
  if not found then
    if required_fixture = 'deep-freezer' then
      raise exception 'Place a deep freezer in your active home first';
    end if;
    raise exception 'Place a fridge in your active home first';
  end if;

  if source_location = 'freezer' then
    if stock.expires_at is not null then
      raise exception 'Frozen food has an invalid active expiry; contact support';
    end if;
    remaining_seconds := stock.frozen_remaining_seconds;
    next_expiry := case
      when remaining_seconds is null then null
      else pg_catalog.now() + pg_catalog.make_interval(secs => remaining_seconds)
    end;
  elsif p_target_location = 'freezer' then
    if stock.expires_at is not null and stock.expires_at <= pg_catalog.now() then
      raise exception 'Expired food cannot be frozen';
    end if;
    remaining_seconds := case
      when stock.expires_at is null then null
      else greatest(1, pg_catalog.ceil(extract(epoch from (stock.expires_at - pg_catalog.now())))::integer)
    end;
    next_expiry := null;
  else
    if stock.expires_at is not null and stock.expires_at <= pg_catalog.now() then
      raise exception 'Expired food cannot be moved';
    end if;
    remaining_seconds := null;
    next_expiry := stock.expires_at;
  end if;

  select * into item from public.inventory_items where id = stock.item_id;
  if not found then raise exception 'Food item not found'; end if;

  if stock.quantity = p_quantity then
    update public.food_stock
    set storage_location = p_target_location,
        expires_at = next_expiry,
        frozen_remaining_seconds = case when p_target_location = 'freezer' then remaining_seconds else null end
    where id = stock.id;
  else
    update public.food_stock
    set quantity = quantity - p_quantity
    where id = stock.id;

    insert into public.food_stock (
      character_id, item_id, storage_location, quantity, expires_at, frozen_remaining_seconds
    ) values (
      cid, stock.item_id, p_target_location, p_quantity, next_expiry,
      case when p_target_location = 'freezer' then remaining_seconds else null end
    );
  end if;

  result := pg_catalog.jsonb_build_object(
    'item', item.name,
    'quantity', p_quantity,
    'from', source_location,
    'to', p_target_location,
    'expires_at', next_expiry,
    'frozen_remaining_seconds', case when p_target_location = 'freezer' then remaining_seconds else null end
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


-- Frozen stock is preserved inventory, not a recipe ingredient until thawed.
create or replace function public.cook_meal(p_meal_slug text, p_servings integer, p_request_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  rec public.food_recipes%rowtype;
  line jsonb;
  batch record;
  ing text;
  sources text[];
  need integer;
  left_need integer;
  have integer;
  take integer;
  dish_id uuid;
  missing jsonb := '[]'::jsonb;
  out_result jsonb;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null then raise exception 'Cooking request ID is required'; end if;
  if p_servings is null or p_servings < 1 or p_servings > 10 then raise exception 'Choose 1 to 10 servings'; end if;
  perform pg_advisory_xact_lock(hashtextextended(cid::text || p_request_id::text, 0));
  select er.result into out_result from public.economy_request_results er
    where er.character_id = cid and er.request_id = p_request_id and er.operation = 'cook_meal';
  if found then return out_result; end if;
  perform 1 from public.characters where id = cid and user_id = uid for update;
  if not found then raise exception 'Character not found'; end if;
  select * into rec from public.food_recipes where meal_slug = p_meal_slug;
  if not found then raise exception 'Unknown recipe'; end if;
  select i.id into dish_id from public.inventory_items i where i.slug = p_meal_slug and i.usable;
  if not found then raise exception 'Unknown dish'; end if;

  -- Check every required line before consuming anything.
  for line in select v.value from jsonb_array_elements(rec.lines) as v(value) loop
    if coalesce((line->>'optional')::boolean, false) then continue; end if;
    ing := line->>'ingredient';
    need := (line->>'quantity')::integer * p_servings;
    sources := case when ing = 'fish' then array['fish', 'fresh_catfish'] else array[ing] end;
    select coalesce(sum(fs.quantity), 0) into have
      from public.food_stock fs join public.inventory_items i on i.id = fs.item_id
      where fs.character_id = cid and i.slug = any(sources)
        and fs.storage_location in ('kitchen', 'fridge')
        and (fs.expires_at is null or fs.expires_at > now());
    if have < need then
      missing := missing || jsonb_build_object('ingredient', ing, 'needed', need, 'have', have);
    end if;
  end loop;
  if jsonb_array_length(missing) > 0 then
    raise exception 'Missing ingredients: %', missing::text;
  end if;

  -- Consume: required lines first, then optional lines, soonest-expiring batch first.
  for line in
    select v.value from jsonb_array_elements(rec.lines) with ordinality as v(value, n)
    order by coalesce((v.value->>'optional')::boolean, false), v.n
  loop
    ing := line->>'ingredient';
    left_need := (line->>'quantity')::integer * p_servings;
    sources := case when ing = 'fish' then array['fish', 'fresh_catfish'] else array[ing] end;
    for batch in
      select fs.id, fs.quantity
      from public.food_stock fs join public.inventory_items i on i.id = fs.item_id
      where fs.character_id = cid and i.slug = any(sources)
        and fs.storage_location in ('kitchen', 'fridge')
        and (fs.expires_at is null or fs.expires_at > now())
      order by fs.expires_at asc nulls last, fs.created_at, fs.id
      for update of fs
    loop
      exit when left_need = 0;
      take := least(batch.quantity, left_need);
      if take = batch.quantity then
        delete from public.food_stock where id = batch.id;
      else
        update public.food_stock set quantity = quantity - take where id = batch.id;
      end if;
      left_need := left_need - take;
    end loop;
  end loop;

  -- Add the finished dish to the fridge, where it keeps for two days.
  insert into public.food_stock (character_id, item_id, storage_location, quantity, expires_at)
  values (cid, dish_id, 'fridge', p_servings * rec.servings, now() + interval '2 days');

  out_result := jsonb_build_object(
    'meal', p_meal_slug,
    'servings', p_servings * rec.servings,
    'storage', 'fridge',
    'expires_in_hours', 48
  );
  insert into public.economy_request_results (character_id, request_id, operation, result)
    values (cid, p_request_id, 'cook_meal', out_result);
  return out_result;
end
$$;

commit;
