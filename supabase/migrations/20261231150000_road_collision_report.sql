-- Collisions during a car trip injure the player and call the ambulance, through the same accident pipeline as scheduled accidents.
-- A collision row has no slot: the scheduler's three daily slots stay as they are.
-- Needs character_trips (20261231145000_character_trips.sql).

alter table public.clinic_accidents alter column slot drop not null;

create or replace function public.road_collision_report(p_impact numeric)
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  t public.character_trips%rowtype;
  impact numeric := greatest(0, least(1, coalesce(p_impact, 0)));
  damage integer;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if impact <= 0 then raise exception 'A collision needs an impact'; end if;

  -- Only a player on a car trip right now can be in a collision.
  select * into t from public.character_trips
    where character_id = cid and user_id = uid and mode = 'car'
      and departed_at <= now() and arrival_at > now()
    order by departed_at desc
    limit 1;
  if not found then raise exception 'No car trip in progress'; end if;

  -- One collision per trip, and one injury at a time.
  if exists(
    select 1 from public.clinic_accidents
    where injured_character_id = cid
      and (injured_at >= t.departed_at or injured_at + interval '50 seconds' > now())
  ) then
    return public.road_accident_status();
  end if;

  -- Up to 30 health for the hardest impact: 30% of the 100 health cap.
  damage := round(impact * 30)::integer;
  insert into public.character_health(character_id, user_id)
    select cid, uid on conflict (character_id) do nothing;
  update public.character_health set
    health = greatest(0, health - damage),
    updated_at = now()
  where character_id = cid;

  insert into public.clinic_accidents(day, slot, starts_at, ends_at, injured_character_id, injured_at)
  values (
    (now() at time zone 'Africa/Lagos')::date,
    null,
    now(),
    now() + interval '30 minutes',
    cid,
    now()
  );

  return public.road_accident_status();
end $$;

revoke all on function public.road_collision_report(numeric) from public, anon;
grant execute on function public.road_collision_report(numeric) to authenticated;
