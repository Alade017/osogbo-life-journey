-- Food cooking: food stock, recipes in the database, dish items, and the cook_meal function.
-- Hunger values are by tier: street 10, home 30, prestige 40, party 25.
begin;

-- 1. Remove the storage columns misapplied to player_items (house furniture table).
drop index if exists public.player_items_food_storage_idx;
alter table public.player_items drop column if exists storage_location;
alter table public.player_items drop column if exists expires_at;

-- 2. Food stock: kitchen and fridge batches, each with an expiry.
create table if not exists public.food_stock (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters(id) on delete cascade,
  item_id uuid not null references public.inventory_items(id),
  storage_location text not null check (storage_location in ('kitchen', 'fridge')),
  quantity integer not null check (quantity > 0),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists food_stock_owner_idx on public.food_stock (character_id, item_id);
alter table public.food_stock enable row level security;
drop policy if exists food_stock_read_own on public.food_stock;
create policy food_stock_read_own on public.food_stock for select to authenticated
  using (character_id = public._my_character_id());
revoke all on public.food_stock from public, anon;
revoke insert, update, delete on public.food_stock from authenticated;
grant select on public.food_stock to authenticated;
grant all on public.food_stock to service_role;

-- 3. Dish items for the cooking menu. Each is usable, stackable and not sold directly.
insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, effects, buy_price, sell_price, sellable)
select v.slug, v.name, 'Cooked dish', 'food', 'package', 0, true, 9, true,
  jsonb_build_object('stat_changes', jsonb_build_object('hunger', v.hunger), 'time_minutes', 5), 0, 0, false
from (values
  ('bread-tea', 'Bread & tea', 10), ('ojojo', 'Ojojo', 10), ('kokoro', 'Kokoro', 10),
  ('boiled-plantain-egg', 'Boiled plantain & egg', 10), ('fried-dodo', 'Fried dodo', 10),
  ('ewa-agoyin', 'Ewa agoyin', 30), ('eba-ewedu', 'Eba & ewedu', 30), ('amala-gbegiri', 'Amala & gbegiri', 30),
  ('yam-porridge', 'Yam porridge', 30), ('ofada-ayamase', 'Ofada rice & ayamase', 30),
  ('pounded-yam-egusi', 'Pounded yam & egusi', 40), ('efo-riro', 'Efo riro', 40), ('suya-platter', 'Suya platter', 40),
  ('party-jollof', 'Party jollof', 25), ('moin-moin', 'Moin moin', 25), ('akara-ogi', 'Akara & ogi', 25),
  ('small-chops-platter', 'Small chops platter', 25), ('chin-chin', 'Chin chin', 25)
) as v(slug, name, hunger)
where not exists (select 1 from public.inventory_items i where i.slug = v.slug);

-- Jollof rice (home tier) is set to the home value.
update public.inventory_items
set effects = jsonb_set(effects, '{stat_changes,hunger}', '-30'::jsonb)
where slug = 'jollof_rice';

-- 4. Recipes in the database, so the server can check them. Public read, no client writes.
create table if not exists public.food_recipes (
  meal_slug text primary key references public.inventory_items(slug),
  lines jsonb not null check (jsonb_typeof(lines) = 'array'),
  servings integer not null default 1 check (servings > 0)
);
alter table public.food_recipes enable row level security;
drop policy if exists food_recipes_read on public.food_recipes;
create policy food_recipes_read on public.food_recipes for select to authenticated using (true);
revoke all on public.food_recipes from public, anon;
revoke insert, update, delete on public.food_recipes from authenticated;
grant select on public.food_recipes to authenticated;
grant all on public.food_recipes to service_role;

insert into public.food_recipes (meal_slug, lines, servings) values
  ('bread-tea', '[{"ingredient":"bread","quantity":1},{"ingredient":"tea-leaves","quantity":1},{"ingredient":"milk","quantity":1},{"ingredient":"sugar","quantity":1}]', 1),
  ('ojojo', '[{"ingredient":"yam-flour","quantity":1},{"ingredient":"scotch-pepper","quantity":1},{"ingredient":"salt","quantity":1},{"ingredient":"vegetable-oil","quantity":1}]', 1),
  ('kokoro', '[{"ingredient":"garri","quantity":1},{"ingredient":"groundnut","quantity":1},{"ingredient":"sugar","quantity":1}]', 1),
  ('boiled-plantain-egg', '[{"ingredient":"plantain","quantity":1},{"ingredient":"eggs","quantity":1},{"ingredient":"salt","quantity":1}]', 1),
  ('fried-dodo', '[{"ingredient":"plantain","quantity":1},{"ingredient":"vegetable-oil","quantity":1},{"ingredient":"scotch-pepper","quantity":1}]', 1),
  ('jollof_rice', '[{"ingredient":"rice","quantity":1},{"ingredient":"tomatoes","quantity":1},{"ingredient":"onions","quantity":1},{"ingredient":"scotch-pepper","quantity":1},{"ingredient":"curry-powder","quantity":1},{"ingredient":"thyme","quantity":1},{"ingredient":"seasoning-cubes","quantity":1},{"ingredient":"vegetable-oil","quantity":1}]', 1),
  ('ewa-agoyin', '[{"ingredient":"beans","quantity":1},{"ingredient":"palm-oil","quantity":1},{"ingredient":"onions","quantity":1},{"ingredient":"scotch-pepper","quantity":1},{"ingredient":"salt","quantity":1}]', 1),
  ('eba-ewedu', '[{"ingredient":"garri","quantity":1},{"ingredient":"ewedu","quantity":1},{"ingredient":"palm-oil","quantity":1},{"ingredient":"iru","quantity":1},{"ingredient":"seasoning-cubes","quantity":1}]', 1),
  ('amala-gbegiri', '[{"ingredient":"yam-flour","quantity":1},{"ingredient":"beans","quantity":1},{"ingredient":"palm-oil","quantity":1},{"ingredient":"onions","quantity":1},{"ingredient":"seasoning-cubes","quantity":1}]', 1),
  ('yam-porridge', '[{"ingredient":"yam","quantity":1},{"ingredient":"palm-oil","quantity":1},{"ingredient":"tomatoes","quantity":1},{"ingredient":"onions","quantity":1},{"ingredient":"efo","quantity":1},{"ingredient":"smoked-fish","quantity":1},{"ingredient":"seasoning-cubes","quantity":1}]', 1),
  ('ofada-ayamase', '[{"ingredient":"ofada-rice","quantity":1},{"ingredient":"green-pepper","quantity":1},{"ingredient":"palm-oil","quantity":1},{"ingredient":"ground-crayfish","quantity":1},{"ingredient":"iru","quantity":1},{"ingredient":"beef","quantity":1}]', 1),
  ('pounded-yam-egusi', '[{"ingredient":"yam","quantity":1},{"ingredient":"egusi","quantity":1},{"ingredient":"palm-oil","quantity":1},{"ingredient":"bitter-leaf","quantity":1},{"ingredient":"stockfish","quantity":1},{"ingredient":"ground-crayfish","quantity":1}]', 1),
  ('efo-riro', '[{"ingredient":"efo","quantity":1},{"ingredient":"palm-oil","quantity":1},{"ingredient":"tomatoes","quantity":1},{"ingredient":"scotch-pepper","quantity":1},{"ingredient":"ground-crayfish","quantity":1},{"ingredient":"smoked-fish","quantity":1},{"ingredient":"beef","quantity":1}]', 1),
  ('suya-platter', '[{"ingredient":"beef","quantity":1},{"ingredient":"scotch-pepper","quantity":1},{"ingredient":"onions","quantity":1},{"ingredient":"groundnut","quantity":1}]', 1),
  ('party-jollof', '[{"ingredient":"rice","quantity":1},{"ingredient":"tomatoes","quantity":1},{"ingredient":"onions","quantity":1},{"ingredient":"chicken","quantity":1},{"ingredient":"curry-powder","quantity":1},{"ingredient":"thyme","quantity":1},{"ingredient":"bay-leaf","quantity":1},{"ingredient":"seasoning-cubes","quantity":1},{"ingredient":"vegetable-oil","quantity":1}]', 1),
  ('moin-moin', '[{"ingredient":"cowpea","quantity":1},{"ingredient":"scotch-pepper","quantity":1},{"ingredient":"onions","quantity":1},{"ingredient":"palm-oil","quantity":1},{"ingredient":"eggs","quantity":1},{"ingredient":"ground-crayfish","quantity":1}]', 1),
  ('akara-ogi', '[{"ingredient":"cowpea","quantity":1},{"ingredient":"onions","quantity":1},{"ingredient":"scotch-pepper","quantity":1},{"ingredient":"vegetable-oil","quantity":1},{"ingredient":"maize","quantity":1}]', 1),
  ('small-chops-platter', '[{"ingredient":"wheat-flour","quantity":1},{"ingredient":"chicken","quantity":1},{"ingredient":"vegetable-oil","quantity":1},{"ingredient":"seasoning-cubes","quantity":1},{"ingredient":"curry-powder","quantity":1}]', 1),
  ('chin-chin', '[{"ingredient":"wheat-flour","quantity":1},{"ingredient":"sugar","quantity":1},{"ingredient":"eggs","quantity":1},{"ingredient":"nutmeg","quantity":1},{"ingredient":"vegetable-oil","quantity":1}]', 1)
on conflict (meal_slug) do update set lines = excluded.lines, servings = excluded.servings;

-- 5. cook_meal: checks the whole recipe, consumes stock, and adds the dish to the fridge.
-- Required lines are checked first; optional lines are used only when stock allows.
create or replace function public.cook_meal(p_meal_slug text, p_servings integer, p_request_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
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

revoke all on function public.cook_meal(text, integer, uuid) from public, anon;
grant execute on function public.cook_meal(text, integer, uuid) to authenticated;

commit;
