-- The meal a player chose to cook is stored on the server when the cook starts, so closing
-- the app mid-cook does not lose it. cook_meal eats the stored meal.
create table if not exists public.cook_meal_choices (
  character_id uuid not null references public.characters(id) on delete cascade,
  request_id uuid not null,
  meal_slug text not null references public.food_recipes(meal_slug),
  created_at timestamptz not null default now(),
  eaten_at timestamptz,
  primary key (character_id, request_id)
);
alter table public.cook_meal_choices enable row level security;
drop policy if exists cook_meal_choices_read on public.cook_meal_choices;
create policy cook_meal_choices_read on public.cook_meal_choices
  for select to authenticated using (character_id = public._my_character_id());
revoke all on public.cook_meal_choices from public, anon;
revoke insert, update, delete on public.cook_meal_choices from authenticated;
grant select on public.cook_meal_choices to authenticated;
grant all on public.cook_meal_choices to service_role;

create or replace function public.set_cook_meal_choice(p_meal_slug text, p_request_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := public._my_character_id(); existing text;
begin
  if cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null then raise exception 'Cooking request ID is required'; end if;
  if not exists (select 1 from public.food_recipes where meal_slug = p_meal_slug) then
    raise exception 'Unknown recipe';
  end if;
  select meal_slug into existing from public.cook_meal_choices
    where character_id = cid and request_id = p_request_id;
  if found then
    if existing <> p_meal_slug then raise exception 'This cook already has a different meal'; end if;
    return;
  end if;
  insert into public.cook_meal_choices (character_id, request_id, meal_slug)
    values (cid, p_request_id, p_meal_slug);
end
$$;

create or replace function public.discard_cook_meal_choice(p_request_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := public._my_character_id();
begin
  if cid is null then raise exception 'Sign in and create a character first'; end if;
  delete from public.cook_meal_choices
    where character_id = cid and request_id = p_request_id and eaten_at is null;
end
$$;

revoke all on function public.set_cook_meal_choice(text, uuid) from public, anon;
revoke all on function public.discard_cook_meal_choice(uuid) from public, anon;
grant execute on function public.set_cook_meal_choice(text, uuid) to authenticated;
grant execute on function public.discard_cook_meal_choice(uuid) to authenticated;

create or replace function public.cook_meal(p_meal_slug text, p_servings integer, p_request_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  chosen text;
  rec public.food_recipes%rowtype;
  item public.inventory_items%rowtype;
  player public.characters%rowtype;
  line jsonb;
  batch record;
  ing text;
  sources text[];
  need integer;
  left_need integer;
  have integer;
  take integer;
  stat_key text;
  stat_delta integer;
  next_health integer;
  next_energy integer;
  next_hunger integer;
  next_thirst integer;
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

  -- The meal chosen at the start is authoritative; the argument is only a fallback.
  select c.meal_slug into chosen from public.cook_meal_choices c
    where c.character_id = cid and c.request_id = p_request_id;
  chosen := coalesce(chosen, p_meal_slug);
  if chosen is null then raise exception 'No meal was chosen for this cook'; end if;

  select * into player from public.characters where id = cid and user_id = uid for update;
  if not found then raise exception 'Character not found'; end if;

  select * into rec from public.food_recipes where meal_slug = chosen;
  if not found then raise exception 'Unknown recipe'; end if;
  select * into item from public.inventory_items i where i.slug = chosen and i.usable;
  if not found then raise exception 'Unknown dish'; end if;
  if jsonb_typeof(item.effects -> 'stat_changes') is distinct from 'object' then
    raise exception 'Dish effect is not configured';
  end if;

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

  next_health := player.health; next_energy := player.energy;
  next_hunger := player.hunger; next_thirst := player.thirst;
  for stat_key, stat_delta in select key, value::text::integer from jsonb_each(item.effects -> 'stat_changes') loop
    if stat_delta < -100 or stat_delta > 100 then raise exception 'Invalid dish effect'; end if;
    case stat_key
      when 'health' then next_health := greatest(0, least(100, next_health + stat_delta));
      when 'energy' then next_energy := greatest(0, least(100, next_energy + stat_delta));
      when 'hunger' then next_hunger := greatest(0, least(100, next_hunger + stat_delta));
      when 'thirst' then next_thirst := greatest(0, least(100, next_thirst + stat_delta));
      else raise exception 'Invalid dish effect stat';
    end case;
  end loop;

  update public.characters set health = next_health, energy = next_energy,
    hunger = next_hunger, thirst = next_thirst where id = cid;

  out_result := jsonb_build_object(
    'meal', chosen,
    'servings', p_servings * rec.servings,
    'health', next_health,
    'energy', next_energy,
    'hunger', next_hunger,
    'thirst', next_thirst
  );
  insert into public.economy_request_results (character_id, request_id, operation, result)
    values (cid, p_request_id, 'cook_meal', out_result);
  update public.cook_meal_choices set eaten_at = now()
    where character_id = cid and request_id = p_request_id;
  return out_result;
end
$$;
