-- Eat a finished dish from the fridge: uses one serving, applies its effects and time cost.
begin;

create or replace function public.eat_fridge_meal(p_stock_id uuid, p_request_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  stock public.food_stock%rowtype;
  item public.inventory_items%rowtype;
  player public.characters%rowtype;
  stat_key text;
  stat_delta integer;
  next_health integer;
  next_energy integer;
  next_hunger integer;
  next_thirst integer;
  time_cost integer;
  new_time jsonb;
  out_result jsonb;
begin
  if uid is null or cid is null then raise exception 'No character'; end if;
  if p_request_id is null then raise exception 'Eating request ID is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(cid::text || p_request_id::text, 0));
  select er.result into out_result from public.economy_request_results er
    where er.character_id = cid and er.request_id = p_request_id and er.operation = 'eat_fridge_meal';
  if found then return out_result; end if;

  select * into player from public.characters where id = cid and user_id = uid for update;
  if not found then raise exception 'Character not found'; end if;
  select * into stock from public.food_stock
    where id = p_stock_id and character_id = cid for update;
  if not found or stock.quantity < 1 then raise exception 'That meal is not in your fridge'; end if;
  if stock.storage_location <> 'fridge' then raise exception 'That meal is not in your fridge'; end if;
  if stock.expires_at is not null and stock.expires_at <= now() then
    raise exception 'That meal has gone off';
  end if;

  select * into item from public.inventory_items where id = stock.item_id;
  if not found or not item.usable then raise exception 'This meal cannot be eaten'; end if;
  if jsonb_typeof(item.effects -> 'stat_changes') is distinct from 'object' then
    raise exception 'Meal effect is not configured';
  end if;
  time_cost := coalesce((item.effects ->> 'time_minutes')::integer, 0);
  if time_cost < 1 or time_cost > 60 then raise exception 'Invalid meal time cost'; end if;

  next_health := player.health; next_energy := player.energy;
  next_hunger := player.hunger; next_thirst := player.thirst;
  for stat_key, stat_delta in select key, value::text::integer from jsonb_each(item.effects -> 'stat_changes') loop
    if stat_delta < -100 or stat_delta > 100 then raise exception 'Invalid meal effect'; end if;
    case stat_key
      when 'health' then next_health := greatest(0, least(100, next_health + stat_delta));
      when 'energy' then next_energy := greatest(0, least(100, next_energy + stat_delta));
      when 'hunger' then next_hunger := greatest(0, least(100, next_hunger + stat_delta));
      when 'thirst' then next_thirst := greatest(0, least(100, next_thirst + stat_delta));
      else raise exception 'Invalid meal effect stat';
    end case;
  end loop;

  update public.characters set health = next_health, energy = next_energy,
    hunger = next_hunger, thirst = next_thirst where id = cid;
  if stock.quantity = 1 then delete from public.food_stock where id = stock.id;
  else update public.food_stock set quantity = quantity - 1 where id = stock.id; end if;

  new_time := public._advance_character_game_time(cid, time_cost);
  out_result := jsonb_build_object(
    'item', item.name, 'category', item.category, 'time_minutes', time_cost,
    'health', next_health, 'energy', next_energy, 'hunger', next_hunger, 'thirst', next_thirst,
    'game_time', new_time
  );
  insert into public.economy_request_results (character_id, request_id, operation, result)
    values (cid, p_request_id, 'eat_fridge_meal', out_result);
  return out_result;
end
$$;

revoke all on function public.eat_fridge_meal(uuid, uuid) from public, anon;
grant execute on function public.eat_fridge_meal(uuid, uuid) to authenticated;

commit;
