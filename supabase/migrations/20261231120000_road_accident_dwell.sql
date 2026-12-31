-- Road accident timeline v2: the ambulance reaches the spot at 15 seconds, treats the injured player until
-- 25 seconds (the ambulance is parked at the spot), then drives them back to the clinic by 50 seconds.
-- Replaces the 40-second timeline in 20261231090000_road_accident_injuries.sql.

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
  treated_now uuid;
  phase text;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;

  select * into a from public.clinic_accidents
    where injured_character_id = cid
    order by injured_at desc
    limit 1;

  if not found or a.injured_at + interval '160 seconds' < now() then return null; end if;

  arrive := a.injured_at + interval '15 seconds';
  depart := a.injured_at + interval '25 seconds';
  clinic_at := a.injured_at + interval '50 seconds';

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
      a.treated_at := now();
    end if;
  end if;

  -- The ambulance has reached the clinic: the player is there now.
  if now() >= clinic_at then
    update public.characters set current_location_id = clinic_id
      where id = cid and current_location_id is distinct from clinic_id;
  end if;

  phase := case
    when now() < arrive then 'dispatched'
    when now() < depart then 'treating'
    when now() < clinic_at then 'returning'
    else 'at-clinic'
  end;

  return jsonb_build_object(
    'id', a.id,
    'phase', phase,
    'injuredAt', a.injured_at,
    'arriveAt', arrive,
    'departAt', depart,
    'clinicAt', clinic_at,
    'treated', a.treated_at is not null
  );
end $$;

create or replace function public.road_accident_check()
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  clinic_id constant uuid := 'd2e5b7f5-69ed-4f5c-a9cb-e05c39b441d2';
  c public.characters%rowtype;
  today date := (now() at time zone 'Africa/Lagos')::date;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  select * into c from public.characters where id = cid and user_id = uid;
  if not found then raise exception 'Character not found'; end if;

  -- Only a player out in the world can be injured: not at the clinic, and somewhere on the map.
  if c.current_location_id is null or c.current_location_id = clinic_id then
    return public.road_accident_status();
  end if;
  -- One injury at a time.
  if exists(
    select 1 from public.clinic_accidents
    where injured_character_id = cid and injured_at + interval '50 seconds' > now()
  ) then
    return public.road_accident_status();
  end if;

  perform public._clinic_ensure_accidents(today - 1);
  perform public._clinic_ensure_accidents(today);
  update public.clinic_accidents set injured_character_id = cid, injured_at = now()
    where id = (
      select id from public.clinic_accidents
      where now() >= starts_at and now() < ends_at and injured_character_id is null
      order by starts_at
      limit 1
      for update skip locked
    );
  return public.road_accident_status();
end $$;

create or replace function public.clinic_active_accident()
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  a public.clinic_accidents%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select * into a from public.clinic_accidents
    where injured_at is not null and now() < injured_at + interval '50 seconds'
    order by injured_at desc
    limit 1;
  if not found then return null; end if;
  return jsonb_build_object('id', a.id, 'startsAt', a.injured_at, 'endsAt', a.injured_at + interval '50 seconds');
end $$;

revoke all on function public.road_accident_status() from public, anon;
grant execute on function public.road_accident_status() to authenticated;
revoke all on function public.road_accident_check() from public, anon;
grant execute on function public.road_accident_check() to authenticated;
revoke all on function public.clinic_active_accident() from public, anon;
grant execute on function public.clinic_active_accident() to authenticated;
