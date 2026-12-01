-- Server-detected arrival. Any change of characters.current_location_id is an arrival and records
-- the visit, first-visit XP, the notification and mission progress. The client no longer claims
-- visits: visit_location (which accepted any location id) is removed.
--
-- travel_to_location is rebuilt from the live definition (weather and traffic use the shared world
-- clock). The only change is that it no longer records visits itself, so a trip is counted once.

create or replace function public._record_location_arrival() returns trigger
language plpgsql security definer set search_path = '' as $$
declare first_visit boolean; loc_name text;
begin
  if new.current_location_id is null or new.current_location_id is not distinct from old.current_location_id then
    return new;
  end if;
  first_visit := not exists (select 1 from public.location_visits
    where character_id = new.id and location_id = new.current_location_id);
  insert into public.location_visits(user_id, character_id, location_id)
    values (new.user_id, new.id, new.current_location_id)
    on conflict (character_id, location_id) do update
      set visit_count = location_visits.visit_count + 1, last_visited_at = now();
  if first_visit then
    select name into loc_name from public.locations where id = new.current_location_id;
    perform public._grant_xp(new.id, 10);
    perform public._notify(new.id, 'Discovered ' || coalesce(loc_name, 'a new place'),
      '+10 XP for exploring a new district.', 'explore');
  end if;
  perform public._recalc_missions(new.id);
  return new;
end $$;

drop trigger if exists characters_record_location_arrival on public.characters;
create trigger characters_record_location_arrival
  after update of current_location_id on public.characters
  for each row execute function public._record_location_arrival();

drop function if exists public.visit_location(uuid);

create or replace function public.travel_to_location(p_location_id uuid, p_mode text)
returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare
  cid uuid := public._my_character_id();
  player public.characters%rowtype;
  destination public.locations%rowtype;
  payment public.wallets%rowtype;
  first_visit boolean;
  trip_fare integer;
  trip_minutes integer;
  base_minutes integer;
  fare_factor numeric;
  duration_factor numeric;
  extra_minutes integer;
  configured_modes jsonb;
  total_game_minutes integer;
  days_passed integer;
  minute_of_day integer;
  new_game_hour integer;
  new_game_minute integer;
  new_game_day integer;
  new_game_weekday integer;
  weather text;
  traffic text;
  condition_multiplier numeric := 1;
  weather_extra integer := 0;
begin
  if cid is null then raise exception 'No character'; end if;
  if p_mode is null or p_mode not in ('walking','danfo','keke','okada','car') then
    raise exception 'Invalid travel mode';
  end if;
  select * into player from public.characters where id = cid and user_id = auth.uid() for update;
  if not found then raise exception 'Character not found'; end if;
  select * into destination from public.locations where id = p_location_id and is_active;
  if not found then raise exception 'Destination is not available'; end if;
  if player.current_location_id = destination.id then raise exception 'You are already at this destination'; end if;
  if player.level < destination.level_required then
    raise exception 'You need level % to travel here', destination.level_required;
  end if;

  configured_modes := destination.metadata -> 'available_transport_modes';
  if jsonb_typeof(configured_modes) = 'array' and not (configured_modes ? p_mode) then
    raise exception '% is not available for this destination', p_mode;
  end if;

  case p_mode
    when 'walking' then fare_factor := 0; duration_factor := 2.4; extra_minutes := 0;
    when 'danfo' then fare_factor := 0.75; duration_factor := 1.25; extra_minutes := 5;
    when 'keke' then fare_factor := 1.15; duration_factor := 0.95; extra_minutes := 2;
    when 'okada' then fare_factor := 1.4; duration_factor := 0.8; extra_minutes := 1;
    when 'car' then fare_factor := 2.2; duration_factor := 0.7; extra_minutes := 2;
  end case;
  trip_fare := ceil(destination.travel_fare * fare_factor)::integer;
  base_minutes := greatest(1, ceil(destination.travel_minutes * duration_factor)::integer + extra_minutes);
  weather := public.world_weather_for_day((public.world_clock()->>'day')::int);
  traffic := case when p_mode = 'walking' then 'light'
    else public.world_traffic_for_time((public.world_clock()->>'hour')::int,(public.world_clock()->>'weekday')::int) end;
  if p_mode <> 'walking' then
    if traffic = 'heavy' then condition_multiplier := condition_multiplier + 0.25;
    elsif traffic = 'moderate' then condition_multiplier := condition_multiplier + 0.1; end if;
    if weather = 'heavy-rain' then condition_multiplier := condition_multiplier + 0.2;
    elsif weather = 'rainy' then condition_multiplier := condition_multiplier + 0.1; end if;
  else
    if weather = 'heavy-rain' then weather_extra := 4;
    elsif weather = 'rainy' then weather_extra := 2; end if;
  end if;
  trip_minutes := greatest(1,ceil(base_minutes * condition_multiplier)::integer + weather_extra);

  if trip_fare > 0 then
    update public.wallets set balance = balance - trip_fare,
      total_expenses = total_expenses + trip_fare
      where character_id = cid and user_id = auth.uid() and balance >= trip_fare returning * into payment;
    if not found then raise exception 'Not enough in-game Naira for this fare (need %)', trip_fare; end if;
    insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description, metadata)
      values (auth.uid(), payment.id, cid, trip_fare, 'expense', 'travel',
        'Travel to ' || destination.name || ' by ' || p_mode,
        jsonb_build_object('mode', p_mode, 'destination_id', destination.id,
          'traffic', traffic, 'weather', weather));
    update public.characters set wealth = least(100, 10 + (payment.balance / 10000)::int) where id = cid;
  end if;

  total_game_minutes := player.game_time_hour * 60 + player.game_time_minute + trip_minutes;
  days_passed := total_game_minutes / 1440;
  minute_of_day := mod(total_game_minutes, 1440);
  new_game_hour := minute_of_day / 60;
  new_game_minute := mod(minute_of_day, 60);
  new_game_day := player.game_day + days_passed;
  new_game_weekday := mod(player.game_weekday + days_passed, 7);
  first_visit := not exists (select 1 from public.location_visits where character_id = cid and location_id = destination.id);

  update public.characters set current_location_id = destination.id,
    virtual_latitude = case when destination.latitude between 7.48 and 8.02
      and destination.longitude between 4.25 and 4.88 then destination.latitude else virtual_latitude end,
    virtual_longitude = case when destination.latitude between 7.48 and 8.02
      and destination.longitude between 4.25 and 4.88 then destination.longitude else virtual_longitude end,
    movement_state = 'idle', game_time_hour = new_game_hour,
    game_time_minute = new_game_minute, game_day = new_game_day, game_weekday = new_game_weekday,
    stress = least(100, stress + case when trip_minutes >= 10 then 2 else 1 end),
    hunger = least(100, hunger + ceil(trip_minutes::numeric / 20)::integer),
    thirst = least(100, thirst + ceil(trip_minutes::numeric / 15)::integer)
    where id = cid;
  -- Visit recording, first-visit XP, the notice and mission progress happen in
  -- _record_location_arrival (trigger on the update above).
  return jsonb_build_object('location', destination.name, 'mode', p_mode, 'fare', trip_fare,
    'travel_minutes', trip_minutes, 'first_visit', first_visit, 'weather', weather, 'traffic', traffic,
    'game_time', jsonb_build_object('minute', new_game_minute, 'hour', new_game_hour,
      'day', new_game_day, 'weekday', new_game_weekday));
end $function$;
