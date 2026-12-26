-- Offline career settlement: credit shifts the character missed while away, on login.
-- Applied to production as "offline_career_settlement".

alter table public.characters add column if not exists last_seen_at timestamptz;

create or replace function public._settle_offline_career(p_char uuid, p_now timestamptz)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $fn$
declare
  player public.characters%rowtype;
  employment public.character_jobs%rowtype;
  job public.jobs%rowtype;
  rnk public.career_ranks%rowtype;
  path public.career_paths%rowtype;
  employed boolean := false;
  home_location uuid;
  cand timestamptz;
  local_t timestamp;
  local_h integer;
  shift_start timestamptz;
  shift_end timestamptz;
  energy_left integer;
  shift_id uuid;
  payment uuid;
  new_level integer;
  shifts integer := 0;
  earned bigint := 0;
  xp_total integer := 0;
  guard integer := 0;
begin
  select * into player from public.characters where id = p_char for update;
  if not found then return jsonb_build_object('shifts', 0, 'earned', 0); end if;
  if player.last_seen_at is null or player.last_seen_at >= p_now then
    return jsonb_build_object('shifts', 0, 'earned', 0);
  end if;
  if exists (select 1 from public.career_shifts where character_id = p_char and status = 'active') then
    update public.characters set last_seen_at = p_now where id = p_char;
    return jsonb_build_object('shifts', 0, 'earned', 0, 'skipped', 'active shift');
  end if;

  select cj.* into employment from public.character_jobs cj join public.jobs j on j.id = cj.job_id
    where cj.character_id = p_char and cj.is_current and j.career_path_slug is not null for update of cj;
  employed := found;
  if employed then
    select * into job from public.jobs where id = employment.job_id and is_available;
    employed := found;
  end if;
  if employed then
    select * into rnk from public.career_ranks where path_slug = job.career_path_slug and level = employment.career_level;
    employed := found and rnk.salary > 0;
    select * into path from public.career_paths where slug = job.career_path_slug;
  end if;

  if employed then
    energy_left := player.energy;
    cand := player.last_seen_at;
    while guard < 60 loop
      guard := guard + 1;
      cand := greatest(cand, coalesce(employment.last_performed_at + make_interval(mins => job.cooldown_minutes), cand));
      local_t := cand at time zone 'Africa/Lagos';
      local_h := extract(hour from local_t)::integer;
      if local_h < job.shift_start_hour then
        shift_start := (date_trunc('day', local_t) + make_interval(hours => job.shift_start_hour)) at time zone 'Africa/Lagos';
      elsif local_h >= job.shift_end_hour then
        shift_start := (date_trunc('day', local_t) + interval '1 day' + make_interval(hours => job.shift_start_hour)) at time zone 'Africa/Lagos';
      else
        shift_start := cand;
      end if;
      exit when shift_start > p_now;
      exit when energy_left < job.energy_cost;

      shift_end := shift_start + make_interval(mins => job.duration_minutes);
      shift_id := gen_random_uuid();
      perform public._credit(p_char, rnk.salary, 'career_shift', 'Career shift ' || shift_id::text);
      select t.id into payment from public.transactions t where t.character_id = p_char and t.category = 'career_shift'
        and t.description = 'Career shift ' || shift_id::text order by t.created_at desc limit 1;
      if payment is null then raise exception 'Career payment could not be recorded'; end if;
      insert into public.career_shifts(id, user_id, character_id, character_job_id, location_id, path_slug, rank_level,
        step_count, status, started_at, next_step_at, completed_at, paid_amount, transaction_id)
        values (shift_id, player.user_id, p_char, employment.id, job.location_id, job.career_path_slug, employment.career_level,
          3, 'completed', shift_start, shift_end, shift_end, rnk.salary, payment);

      energy_left := energy_left - job.energy_cost;
      update public.characters set energy = energy_left,
        happiness = least(100, happiness + path.mood_reward),
        hunger = least(100, hunger + job.hunger_cost),
        thirst = least(100, thirst + job.thirst_cost),
        career = least(100, career + 1)
        where id = p_char;
      update public.character_jobs set times_performed = times_performed + 1, last_performed_at = shift_end
        where id = employment.id;
      employment.last_performed_at := shift_end;
      if to_regprocedure('public.apply_party_mood(uuid,uuid,integer)') is not null then
        perform public.apply_party_mood(p_char, player.user_id, path.mood_reward);
      end if;
      new_level := public._grant_xp(p_char, job.xp_reward);
      perform public._advance_character_game_time(p_char, job.duration_minutes);

      cand := shift_end;
      shifts := shifts + 1;
      earned := earned + rnk.salary;
      xp_total := xp_total + job.xp_reward;
    end loop;
  end if;

  if shifts > 0 then
    perform public._recalc_missions(p_char);
    select l.id into home_location from public.character_home_districts chd
      join public.home_districts d on d.slug = chd.district_slug
      join public.locations l on l.id = d.location_id
      where chd.character_id = p_char;
    if home_location is not null then
      update public.characters set current_location_id = home_location, inside_home_property_id = null where id = p_char;
    end if;
    perform public._notify(p_char, 'Work while you were away',
      'You worked ' || shifts || case when shifts = 1 then ' shift' else ' shifts' end || ' and earned ' || earned || '.',
      'career');
  end if;

  update public.characters set last_seen_at = p_now where id = p_char;
  return jsonb_build_object('shifts', shifts, 'earned', earned, 'xp', xp_total, 'homeLocationId', home_location);
end $fn$;

create or replace function public.settle_offline_career()
returns jsonb
language plpgsql
security definer
set search_path to ''
as $fn$
declare cid uuid := public._my_character_id();
begin
  if cid is null or auth.uid() is null then raise exception 'Sign in and create a character first'; end if;
  return public._settle_offline_career(cid, now());
end $fn$;

create or replace function public.touch_last_seen()
returns void
language sql
security definer
set search_path to ''
as $fn$
  update public.characters set last_seen_at = now()
    where id = public._my_character_id() and user_id = auth.uid();
$fn$;

revoke all on function public._settle_offline_career(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.settle_offline_career() from public, anon;
grant execute on function public.settle_offline_career() to authenticated;
revoke all on function public.touch_last_seen() from public, anon;
grant execute on function public.touch_last_seen() to authenticated;
