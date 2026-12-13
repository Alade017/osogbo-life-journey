-- Eat uses a ready meal from the fridge. The eat action is done at a placed dining chair;
-- a placed dining table adds +5 fun. The dish is chosen when eating starts (like cooking),
-- and eat_ready_meal consumes it and applies its effects when the timer ends.

-- 1. Choices now record what they are for, and ready meals need not be recipes.
alter table public.cook_meal_choices
  add column if not exists action text not null default 'cook' check (action in ('cook', 'eat'));
alter table public.cook_meal_choices drop constraint if exists cook_meal_choices_meal_slug_fkey;

drop function if exists public.set_cook_meal_choice(text, uuid);
create function public.set_cook_meal_choice(p_meal_slug text, p_request_id uuid, p_action text default 'cook')
returns void language plpgsql security definer set search_path = public as $$
declare
  cid uuid := public._my_character_id();
  existing_slug text;
  existing_action text;
begin
  if cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null then raise exception 'Request ID is required'; end if;
  if p_action = 'cook' then
    if not exists (select 1 from public.food_recipes where meal_slug = p_meal_slug) then
      raise exception 'Unknown recipe';
    end if;
  elsif p_action = 'eat' then
    if not exists (select 1 from public.inventory_items i where i.slug = p_meal_slug and i.effects ? 'stat_changes') then
      raise exception 'Unknown ready meal';
    end if;
  else
    raise exception 'Unknown meal action';
  end if;
  select meal_slug, action into existing_slug, existing_action
    from public.cook_meal_choices where character_id = cid and request_id = p_request_id;
  if found then
    if existing_slug <> p_meal_slug or existing_action <> p_action then
      raise exception 'This activity already has a different meal';
    end if;
    return;
  end if;
  insert into public.cook_meal_choices (character_id, request_id, meal_slug, action)
    values (cid, p_request_id, p_meal_slug, p_action);
end
$$;
revoke all on function public.set_cook_meal_choice(text, uuid, text) from public, anon;
grant execute on function public.set_cook_meal_choice(text, uuid, text) to authenticated;

-- 2. Eat a ready meal from the fridge.
create or replace function public.eat_ready_meal(p_request_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  chosen text;
  player public.characters%rowtype;
  item public.inventory_items%rowtype;
  stock record;
  stat_key text;
  stat_delta integer;
  next_health integer;
  next_energy integer;
  next_hunger integer;
  next_thirst integer;
  out_result jsonb;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null then raise exception 'Eating request ID is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(cid::text || p_request_id::text, 0));
  select er.result into out_result from public.economy_request_results er
    where er.character_id = cid and er.request_id = p_request_id and er.operation = 'eat_ready_meal';
  if found then return out_result; end if;

  select c.meal_slug into chosen from public.cook_meal_choices c
    where c.character_id = cid and c.request_id = p_request_id and c.action = 'eat';
  if chosen is null then raise exception 'No ready meal was chosen'; end if;

  select * into player from public.characters where id = cid and user_id = uid for update;
  if not found then raise exception 'Character not found'; end if;
  select * into item from public.inventory_items i where i.slug = chosen and i.effects ? 'stat_changes';
  if not found then raise exception 'Unknown ready meal'; end if;
  if jsonb_typeof(item.effects -> 'stat_changes') is distinct from 'object' then
    raise exception 'Dish effect is not configured';
  end if;

  select fs.id, fs.quantity into stock
    from public.food_stock fs join public.inventory_items i on i.id = fs.item_id
    where fs.character_id = cid and i.slug = chosen and fs.storage_location = 'fridge'
      and (fs.expires_at is null or fs.expires_at > now())
    order by fs.expires_at asc nulls last, fs.created_at, fs.id
    limit 1 for update of fs;
  if not found then raise exception 'No ready meal in your fridge'; end if;
  if stock.quantity > 1 then
    update public.food_stock set quantity = quantity - 1 where id = stock.id;
  else
    delete from public.food_stock where id = stock.id;
  end if;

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
    'health', next_health,
    'energy', next_energy,
    'hunger', next_hunger,
    'thirst', next_thirst
  );
  insert into public.economy_request_results (character_id, request_id, operation, result)
    values (cid, p_request_id, 'eat_ready_meal', out_result);
  update public.cook_meal_choices set eaten_at = now()
    where character_id = cid and request_id = p_request_id;
  return out_result;
end
$$;
revoke all on function public.eat_ready_meal(uuid) from public, anon;
grant execute on function public.eat_ready_meal(uuid) to authenticated;

-- 3. Patches to existing functions. Each replacement must match exactly once in the live
--    definition, otherwise the migration stops without changing anything.
do $$
declare
  def text;
  pair record;
begin
  select pg_get_functiondef(
    'public.personal_simulation_command(uuid, bigint, text, text, text, boolean, numeric, jsonb)'::regprocedure
  ) into def;

  for pair in
    select * from (values
      (
        $old$when 'eat' then duration:=20; changes:='{"hunger":35,"fun":3}';$old$,
        $new$when 'eat' then duration:=20; changes:='{"fun":3}'; furniture:='dining-chair';$new$
      ),
      (
        $old$-- District power cut: electric appliances (stove, computer, television) cannot start.$old$,
        $new$-- Eating needs a ready meal in the fridge; eat_ready_meal eats it when the timer ends.
      if p_command='start' and p_action='eat' and not exists(select 1 from public.food_stock fs join public.inventory_items i on i.id=fs.item_id where fs.character_id=cid and fs.storage_location='fridge' and i.effects ? 'stat_changes' and (fs.expires_at is null or fs.expires_at>now())) then raise exception 'Cook or buy a ready meal first'; end if;
      -- District power cut: electric appliances (stove, computer, television) cannot start.$new$
      ),
      (
        $old$if c.personality='creative' and p_action in ('cook','watch_tv') then changes:=jsonb_set(changes,'{fun}',to_jsonb((changes->>'fun')::int+4)); end if;$old$,
        $new$if c.personality='creative' and p_action in ('cook','watch_tv') then changes:=jsonb_set(changes,'{fun}',to_jsonb((changes->>'fun')::int+4)); end if;
        if p_action='eat' and exists(select 1 from public.house_placements hp join public.player_houses room on room.id=hp.player_house_id join public.content_items ci on ci.id=hp.item_id where room.player_property_id=c.inside_home_property_id and room.player_id=auth.uid() and room.status in ('active','overdue') and ci.art_key='dining-table') then changes:=jsonb_set(changes,'{fun}',to_jsonb((changes->>'fun')::int+5)); end if;$new$
      )
    ) as v(old_text, new_text)
  loop
    if (length(def) - length(replace(def, pair.old_text, ''))) / length(pair.old_text) <> 1 then
      raise exception 'Live personal_simulation_command differs from the expected definition: %', left(pair.old_text, 60);
    end if;
    def := replace(def, pair.old_text, pair.new_text);
  end loop;

  execute def;
end
$$;

do $$
declare
  def text;
  old_text text := 'where c.character_id = cid and c.request_id = p_request_id;';
  new_text text := 'where c.character_id = cid and c.request_id = p_request_id and c.action = ''cook'';';
begin
  select pg_get_functiondef('public.cook_meal(text, integer, uuid)'::regprocedure) into def;
  if (length(def) - length(replace(def, old_text, ''))) / length(old_text) <> 1 then
    raise exception 'Live cook_meal differs from the expected definition';
  end if;
  execute replace(def, old_text, new_text);
end
$$;
