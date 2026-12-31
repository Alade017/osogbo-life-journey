-- Accident discharge and the travel and home lock. The player is discharged two minutes after reaching the clinic,
-- and is held at the clinic, unable to travel or go home, until then.

-- Under treatment from the injury until discharge: two minutes after reaching the clinic (170 seconds in all).
create or replace function public._road_accident_discharge_at(injured timestamptz)
returns timestamptz language sql stable as $$
  select injured + interval '170 seconds'
$$;

-- True while an accident has not yet reached discharge. Travel and going home are refused meanwhile.
create or replace function public._road_accident_under_treatment(cid uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists (
    select 1 from public.clinic_accidents
    where injured_character_id = cid
      and now() < public._road_accident_discharge_at(injured_at)
  )
$$;
revoke all on function public._road_accident_discharge_at(timestamptz) from public, anon, authenticated;
revoke all on function public._road_accident_under_treatment(uuid) from public, anon, authenticated;

create or replace function public.road_accident_status()
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  clinic_id constant uuid := 'd2e5b7f5-69ed-4f5c-a9cb-e05c39b441d2';
  a public.clinic_accidents%rowtype;
  arrive timestamptz;
  depart timestamptz;
  clinic_at timestamptz;
  discharge_at timestamptz;
  treated_now uuid;
  phase text;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;

  select * into a from public.clinic_accidents
    where injured_character_id = cid
    order by injured_at desc
    limit 1;

  if not found or a.injured_at + interval '180 seconds' < now() then return null; end if;

  arrive := a.injured_at + interval '15 seconds';
  depart := a.injured_at + interval '19 seconds';
  clinic_at := a.injured_at + interval '50 seconds';
  discharge_at := public._road_accident_discharge_at(a.injured_at);

  insert into public.notifications(user_id, character_id, title, body, kind, dedupe_key)
    values (uid, cid, 'You were knocked down on the road', 'An ambulance is on its way to you.',
      'road_accident', 'road_accident:' || a.id || ':hurt')
    on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;

  -- Treatment on arrival, once.
  if now() >= arrive then
    update public.clinic_accidents set treated_at = now()
      where id = a.id and treated_at is null
      returning id into treated_now;
    if treated_now is not null then
      insert into public.character_health(character_id, user_id)
        select cid, uid on conflict (character_id) do nothing;
      update public.character_health set
        health = greatest(0, least(100, health + 30)),
        updated_at = now()
      where character_id = cid;
      insert into public.notifications(user_id, character_id, title, body, kind, dedupe_key)
        values (uid, cid, 'The rescue team is treating you', 'Your health is recovering.',
          'road_accident', 'road_accident:' || a.id || ':treated')
        on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
      a.treated_at := now();
    end if;
  end if;

  -- The ambulance has reached the clinic: the player is there now.
  if now() >= clinic_at then
    update public.characters set current_location_id = clinic_id
      where id = cid and current_location_id is distinct from clinic_id;
    insert into public.notifications(user_id, character_id, title, body, kind, dedupe_key)
      values (uid, cid, 'You have reached the clinic', 'You will be discharged in two minutes.',
        'road_accident', 'road_accident:' || a.id || ':clinic')
      on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  end if;

  -- Discharged automatically once the treatment time is over, which lifts the travel and home lock.
  if now() >= discharge_at then
    insert into public.notifications(user_id, character_id, title, body, kind, dedupe_key)
      values (uid, cid, 'You have been discharged', 'You can travel and go home again.',
        'road_accident', 'road_accident:' || a.id || ':discharged')
      on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  end if;

  phase := case
    when now() < arrive then 'dispatched'
    when now() < depart then 'treating'
    when now() < clinic_at then 'returning'
    when now() < discharge_at then 'at-clinic'
    else 'discharged'
  end;

  return jsonb_build_object(
    'id', a.id,
    'phase', phase,
    'injuredAt', a.injured_at,
    'arriveAt', arrive,
    'departAt', depart,
    'clinicAt', clinic_at,
    'dischargeAt', discharge_at,
    'treated', a.treated_at is not null
  );
end $$;

revoke all on function public.road_accident_status() from public, anon;
grant execute on function public.road_accident_status() to authenticated;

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
  if public._road_accident_under_treatment(cid) then
    raise exception 'You are still under treatment at the clinic. You can travel once you are discharged.';
  end if;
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

  if p_mode = 'car' and not exists (select 1 from public.character_vehicles cv where cv.character_id = cid) then
    raise exception 'You need to own a car to travel by car';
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

  -- The trip window the client plays back: one second per trip minute, so a car trip is under way for
  -- trip_minutes seconds from now. Road collisions are only counted during a car trip.
  insert into public.character_trips(character_id, user_id, mode, departed_at, arrival_at)
    values (cid, auth.uid(), p_mode, now(), now() + make_interval(secs => trip_minutes));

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

revoke all on function public.travel_to_location(uuid, text) from public, anon;
grant execute on function public.travel_to_location(uuid, text) to authenticated;

create or replace function public.enter_player_home()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  cid uuid := public._my_character_id();
  player public.characters%rowtype;
  home_id uuid;
  destination_id uuid;
  trip jsonb := null;
begin
  if auth.uid() is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  select * into player from public.characters where id = cid and user_id = auth.uid() for update;
  if not found then raise exception 'Character not found'; end if;
  if public._road_accident_under_treatment(cid) then
    raise exception 'You are still under treatment at the clinic. You can go home once you are discharged.';
  end if;
  select tenancy.id, listing.location_id into home_id, destination_id
    from public.player_properties tenancy
    join public.game_properties listing on listing.id = tenancy.property_id
    join public.player_houses room on room.player_property_id = tenancy.id
    where tenancy.character_id = cid and tenancy.user_id = auth.uid()
      and tenancy.is_active and tenancy.is_home
      and listing.house_type_id is not null
      and room.player_id = auth.uid() and room.status in ('active','overdue')
    for share of tenancy, listing, room;
  if home_id is null then raise exception 'No active home is available'; end if;
  if player.current_location_id is distinct from destination_id then
    trip := public.travel_to_location(destination_id, 'walking');
  end if;
  update public.characters set inside_home_property_id = home_id where id = cid;
  return jsonb_build_object('playerPropertyId', home_id, 'locationId', destination_id, 'trip', trip);
end $function$;

revoke all on function public.enter_player_home() from public, anon;
grant execute on function public.enter_player_home() to authenticated;
