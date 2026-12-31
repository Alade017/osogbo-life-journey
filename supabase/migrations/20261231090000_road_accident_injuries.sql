-- Real road accidents: a scheduled slot only resolves when a player is out in the world, and that player is injured.
-- The server then runs the ambulance timeline: dispatched, treating on arrival (+30 health), returning, at the clinic.
-- Timeline (seconds after injury): arrival 15, at the clinic 40. Phases are read from the server clock, no cron job.

alter table public.clinic_accidents
  add column if not exists injured_character_id uuid references public.characters(id) on delete set null,
  add column if not exists injured_at timestamptz,
  add column if not exists treated_at timestamptz;

create index if not exists clinic_accidents_injured_idx
  on public.clinic_accidents(injured_character_id, injured_at desc)
  where injured_character_id is not null;

-- The caller's latest injury with its timeline. Applies the treatment on arrival and moves the player to the clinic at the end.
create or replace function public.road_accident_status()
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  clinic_id constant uuid := 'd2e5b7f5-69ed-4f5c-a9cb-e05c39b441d2';
  a public.clinic_accidents%rowtype;
  arrive timestamptz;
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
  clinic_at := a.injured_at + interval '40 seconds';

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
    when now() < clinic_at then 'returning'
    else 'at-clinic'
  end;

  return jsonb_build_object(
    'id', a.id,
    'phase', phase,
    'injuredAt', a.injured_at,
    'arriveAt', arrive,
    'clinicAt', clinic_at,
    'treated', a.treated_at is not null
  );
end $$;

-- Called while a player is out in the world. Takes the first open slot in its window for this player, if the player is not already injured.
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
    where injured_character_id = cid and injured_at + interval '40 seconds' > now()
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

-- The accident the clinic is attending right now, for everyone. Null when no ambulance is out.
create or replace function public.clinic_active_accident()
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  a public.clinic_accidents%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select * into a from public.clinic_accidents
    where injured_at is not null and now() < injured_at + interval '40 seconds'
    order by injured_at desc
    limit 1;
  if not found then return null; end if;
  return jsonb_build_object('id', a.id, 'startsAt', a.injured_at, 'endsAt', a.injured_at + interval '40 seconds');
end $$;

-- Treatment is automatic in the ambulance now, so the manual emergency action is removed.
create or replace function public.clinic_visit_action(p_action text, p_request text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  c public.characters%rowtype;
  clinic_id constant uuid := 'd2e5b7f5-69ed-4f5c-a9cb-e05c39b441d2';
  price bigint; health_delta int := 0; stress_delta int := 0;
  h public.character_health%rowtype;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request is null or length(p_request) not between 1 and 120 then raise exception 'Invalid visit request'; end if;

  select * into c from public.characters where id=cid and user_id=uid for update;
  if not found then raise exception 'Character not found'; end if;
  if c.current_location_id is distinct from clinic_id then raise exception 'Visit the community clinic first'; end if;

  case p_action
    when 'full-checkup' then price:=15000; health_delta:=20; stress_delta:=-5;
    when 'blood-pressure' then price:=0; health_delta:=3;
    when 'rest-bed' then price:=0; health_delta:=5; stress_delta:=-15;
    when 'rest-observation' then price:=0; health_delta:=5; stress_delta:=-15;
    when 'sit-rest' then price:=0; stress_delta:=-5;
    when 'blood-test' then price:=8000; health_delta:=5;
    when 'pregnancy-check' then price:=6000; health_delta:=8;
    when 'book-scan' then price:=20000; health_delta:=4;
    else raise exception 'This clinic action is not available yet';
  end case;

  -- A retried request returns the current values without charging or changing needs again.
  if exists(select 1 from public.clinic_action_receipts where character_id=cid and request_id=p_request) then
    if not exists(select 1 from public.clinic_action_receipts where character_id=cid and request_id=p_request and action_id=p_action) then
      raise exception 'Request belongs to a different visit';
    end if;
  else
    insert into public.clinic_action_receipts(character_id, request_id, action_id)
    values(cid, p_request, p_action);
    if price > 0 then perform public._clinic_debit(cid, uid, price, 'Clinic: ' || p_action); end if;
    insert into public.character_health(character_id, user_id) values(cid, uid) on conflict (character_id) do nothing;
    update public.character_health set
      health = greatest(0, least(100, health + health_delta)),
      stress = greatest(0, least(100, stress + stress_delta)),
      updated_at = now()
    where character_id = cid;
  end if;

  select * into h from public.character_health where character_id=cid;
  return jsonb_build_object('health', h.health, 'stress', h.stress);
end $$;

revoke all on function public.road_accident_status() from public, anon;
grant execute on function public.road_accident_status() to authenticated;
revoke all on function public.road_accident_check() from public, anon;
grant execute on function public.road_accident_check() to authenticated;
revoke all on function public.clinic_active_accident() from public, anon;
grant execute on function public.clinic_active_accident() to authenticated;
revoke all on function public.clinic_visit_action(text, text) from public, anon;
grant execute on function public.clinic_visit_action(text, text) to authenticated;
