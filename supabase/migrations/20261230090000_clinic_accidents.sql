-- Clinic accidents: three scheduled road accidents a day (Lagos time), each lasting 30 minutes.
-- While one is active, the clinic can treat the injured. Treatment is free and restores a fixed 30 health.
-- Schedules are created lazily on first read, so no cron job is needed.

create table if not exists public.clinic_accidents (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  slot smallint not null check (slot between 1 and 3),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (ends_at = starts_at + interval '30 minutes'),
  unique (day, slot)
);

alter table public.clinic_accidents enable row level security;
-- No client policies: players read accidents only through clinic_active_accident.

alter table public.clinic_action_receipts
  add column if not exists accident_id uuid references public.clinic_accidents(id) on delete set null;

-- A character can be treated once for each accident.
create unique index if not exists clinic_action_receipts_one_per_accident
  on public.clinic_action_receipts(character_id, accident_id)
  where accident_id is not null;

-- Creates the three accidents for a Lagos day if they do not exist yet. Internal helper.
create or replace function public._clinic_ensure_accidents(p_day date)
returns void language plpgsql security definer set search_path=public as $$
declare
  base timestamptz := (p_day::timestamp at time zone 'Africa/Lagos');
  band_start timestamptz;
  starts timestamptz;
  i int;
begin
  -- One accident in each six-hour band of the day, starting at 06:00 and fitting inside the band.
  for i in 1..3 loop
    band_start := base + interval '6 hours' + (i - 1) * interval '6 hours';
    starts := band_start + floor(random() * 300) * interval '1 minute';
    insert into public.clinic_accidents(day, slot, starts_at, ends_at)
    values (p_day, i, starts, starts + interval '30 minutes')
    on conflict (day, slot) do nothing;
  end loop;
end $$;

-- The accident happening at the clinic now, or null. Players call this to see whether to show the emergency.
create or replace function public.clinic_active_accident()
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  today date := (now() at time zone 'Africa/Lagos')::date;
  a public.clinic_accidents%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  -- Yesterday's late accident can still be running after midnight, so both days are made.
  perform public._clinic_ensure_accidents(today - 1);
  perform public._clinic_ensure_accidents(today);
  select * into a from public.clinic_accidents
    where now() >= starts_at and now() < ends_at
    order by starts_at limit 1;
  if not found then return null; end if;
  return jsonb_build_object('id', a.id, 'startsAt', a.starts_at, 'endsAt', a.ends_at);
end $$;

create or replace function public.clinic_visit_action(p_action text, p_request text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  c public.characters%rowtype;
  clinic_id constant uuid := 'd2e5b7f5-69ed-4f5c-a9cb-e05c39b441d2';
  price bigint; health_delta int := 0; stress_delta int := 0;
  emergency boolean := false;
  v_accident uuid := null;
  acc public.clinic_accidents%rowtype;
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
    when 'emergency-response' then price:=0; health_delta:=30; emergency:=true;
    else raise exception 'This clinic action is not available yet';
  end case;

  -- A retried request returns the current values without charging or changing needs again.
  if exists(select 1 from public.clinic_action_receipts where character_id=cid and request_id=p_request) then
    if not exists(select 1 from public.clinic_action_receipts where character_id=cid and request_id=p_request and action_id=p_action) then
      raise exception 'Request belongs to a different visit';
    end if;
  else
    if emergency then
      perform public._clinic_ensure_accidents((now() at time zone 'Africa/Lagos')::date);
      select * into acc from public.clinic_accidents
        where now() >= starts_at and now() < ends_at
        order by starts_at limit 1;
      if not found then raise exception 'No emergency is happening at the clinic right now'; end if;
      if exists(select 1 from public.clinic_action_receipts r where r.character_id=cid and r.accident_id=acc.id) then
        raise exception 'You have already been treated for this emergency';
      end if;
      v_accident := acc.id;
    end if;
    insert into public.clinic_action_receipts(character_id, request_id, action_id, accident_id)
    values(cid, p_request, p_action, v_accident);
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

revoke all on function public._clinic_ensure_accidents(date) from public, anon, authenticated;
revoke all on function public.clinic_active_accident() from public, anon;
grant execute on function public.clinic_active_accident() to authenticated;
revoke all on function public.clinic_visit_action(text, text) from public, anon;
grant execute on function public.clinic_visit_action(text, text) to authenticated;
