-- Car ownership: players buy cars at PrimeRide (car-dealership) with their in-game balance.
-- Car travel now requires owning at least one car. Prices live in dealership_vehicles so they can
-- be tuned without a code change.

create table public.dealership_vehicles (
  model_id text primary key,
  name text not null,
  category text not null check (category in ('standard', 'exotic')),
  price integer not null check (price > 0),
  is_active boolean not null default true,
  sort_order integer not null default 0
);

alter table public.dealership_vehicles enable row level security;
create policy dealership_vehicles_read on public.dealership_vehicles for select to anon, authenticated using (true);
grant select on public.dealership_vehicles to anon, authenticated;

insert into public.dealership_vehicles (model_id, name, category, price, sort_order) values
  ('civic-1998', 'Honda Civic 1998', 'standard', 900000, 1),
  ('corolla-2000', 'Toyota Corolla 2000', 'standard', 950000, 2),
  ('yaris-2007', 'Toyota Yaris 2007', 'standard', 1100000, 3),
  ('accord-2005', 'Honda Accord 2005', 'standard', 1300000, 4),
  ('camry-2008', 'Toyota Camry 2008', 'standard', 1500000, 5),
  ('rav4-2014', 'Toyota RAV4 2014', 'standard', 2000000, 6),
  ('rx350-2015', 'Lexus RX 350 2015', 'standard', 2400000, 7),
  ('c300-2014', 'Mercedes C300 2014', 'standard', 2600000, 8),
  ('ivm-g5-2021', 'IVM G5 2021', 'standard', 2200000, 9),
  ('highlander-2018', 'Toyota Highlander 2018', 'standard', 2800000, 10),
  ('hilux-2022', 'Toyota Hilux 2022', 'standard', 3200000, 11),
  ('prado-2024', 'Toyota Prado 2024', 'standard', 3800000, 12),
  ('range-rover-2025', 'Range Rover 2025', 'standard', 6500000, 13),
  ('g63-2025', 'Mercedes G63 2025', 'standard', 9500000, 14),
  ('911-gt3-2025', 'Porsche 911 GT3 2025', 'exotic', 45000000, 15),
  ('296-gtb-2026', 'Ferrari 296 GTB 2026', 'exotic', 52000000, 16),
  ('temerario-2026', 'Ferrari Temerario 2026', 'exotic', 56000000, 17),
  ('revuelto-2026', 'Lamborghini Revuelto 2026', 'exotic', 80000000, 18),
  ('urus-se-2026', 'Lamborghini Urus SE 2026', 'exotic', 38000000, 19),
  ('purosangue-2026', 'Ferrari Purosangue 2026', 'exotic', 60000000, 20);

create table public.character_vehicles (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters(id) on delete cascade,
  user_id uuid not null default auth.uid(),
  model_id text not null references public.dealership_vehicles(model_id),
  price_paid integer not null,
  purchased_at timestamptz not null default now()
);

create index character_vehicles_character_idx on public.character_vehicles (character_id);

alter table public.character_vehicles enable row level security;
create policy character_vehicles_own_read on public.character_vehicles
  for select to authenticated using (user_id = auth.uid());
grant select on public.character_vehicles to authenticated;

create or replace function public.buy_dealership_vehicle(p_model_id text)
returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare
  cid uuid := public._my_character_id();
  player public.characters%rowtype;
  vehicle public.dealership_vehicles%rowtype;
  showroom_id uuid;
  payment public.wallets%rowtype;
  new_id uuid;
begin
  if cid is null then raise exception 'No character'; end if;
  select * into player from public.characters where id = cid and user_id = auth.uid() for update;
  if not found then raise exception 'Character not found'; end if;
  select * into vehicle from public.dealership_vehicles where model_id = p_model_id and is_active;
  if not found then raise exception 'That car is not for sale'; end if;
  select id into showroom_id from public.locations where slug = 'car-dealership' and is_active;
  if player.current_location_id is distinct from showroom_id then
    raise exception 'Go to PrimeRide to buy a car';
  end if;

  update public.wallets set balance = balance - vehicle.price,
    total_expenses = total_expenses + vehicle.price
    where character_id = cid and user_id = auth.uid() and balance >= vehicle.price
    returning * into payment;
  if not found then raise exception 'Not enough in-game Naira for this car (need %)', vehicle.price; end if;

  insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description, metadata)
    values (auth.uid(), payment.id, cid, vehicle.price, 'expense', 'purchase',
      'Bought ' || vehicle.name || ' at PrimeRide',
      jsonb_build_object('model_id', vehicle.model_id, 'destination', 'car-dealership'));

  insert into public.character_vehicles (character_id, user_id, model_id, price_paid)
    values (cid, auth.uid(), vehicle.model_id, vehicle.price)
    returning id into new_id;

  return jsonb_build_object('vehicle_id', new_id, 'model_id', vehicle.model_id,
    'name', vehicle.name, 'price', vehicle.price, 'balance', payment.balance);
end $function$;

revoke execute on function public.buy_dealership_vehicle(text) from public, anon;
grant execute on function public.buy_dealership_vehicle(text) to authenticated, service_role;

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
