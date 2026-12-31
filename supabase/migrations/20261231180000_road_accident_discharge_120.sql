-- The whole accident, injury to discharge, takes 120 seconds: discharged 120 seconds after the injury.
-- The clinic arrival stays at 50 seconds, so the wait at the clinic is 70 seconds.
create or replace function public._road_accident_discharge_at(injured timestamptz)
returns timestamptz language sql stable as $$
  select injured + interval '120 seconds'
$$;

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

  if not found or a.injured_at + interval '130 seconds' < now() then return null; end if;

  arrive := a.injured_at + interval '15 seconds';
  depart := a.injured_at + interval '19 seconds';
  clinic_at := a.injured_at + interval '50 seconds';
  discharge_at := public._road_accident_discharge_at(a.injured_at);

  insert into public.notifications(user_id, character_id, title, body, kind, dedupe_key)
    values (uid, cid, 'You were knocked down on the road', 'An ambulance is on its way to you.',
      'road_accident', 'road_accident:' || a.id || ':hurt')
    on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;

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

  if now() >= clinic_at then
    update public.characters set current_location_id = clinic_id
      where id = cid and current_location_id is distinct from clinic_id;
    insert into public.notifications(user_id, character_id, title, body, kind, dedupe_key)
      values (uid, cid, 'You have reached the clinic', 'You will be discharged shortly.',
        'road_accident', 'road_accident:' || a.id || ':clinic')
      on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  end if;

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
