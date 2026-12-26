-- Timed venue actions: drinks, volunteer work, carrying bags, produce sorting and conversations
-- run for their real length (1 game minute = 6 real seconds) and apply their effects only when
-- the timer ends. Instant venue actions keep working exactly as before. Leaving the venue cancels.

alter table public.characters add column if not exists map_timed_action jsonb;

-- Moving to another location clears any running timed venue action.
create or replace function public._clear_timed_map_action_on_move()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.current_location_id is distinct from old.current_location_id then
    new.map_timed_action := null;
  end if;
  return new;
end $$;

drop trigger if exists clear_timed_map_action_on_move on public.characters;
create trigger clear_timed_map_action_on_move
  before update of current_location_id on public.characters
  for each row execute function public._clear_timed_map_action_on_move();

update public.map_landmark_actions
set definition = definition || '{"timed": true}'::jsonb
where (landmark_id, id) in (
  ('lantern-club', 'club-refreshment'),
  ('lantern-club', 'club-social'),
  ('sports-ground', 'sport-volunteer'),
  ('east-transit-terminal', 'east-transit-terminal-porter'),
  ('eastside-produce-coop', 'eastside-produce-coop-sort'),
  ('transit-park', 'transit-meet-travelers'),
  ('transit-park', 'transit-ask-helper'),
  ('community-police', 'police-ask-directions'),
  ('community-police', 'police-community-meeting'),
  ('civic-court', 'court-ask-clerk')
);

-- Same validation as before; timed actions start a timer and return without applying effects.
create or replace function public.perform_map_place_action(
  p_user_id uuid,
  p_landmark_id text,
  p_action_id text,
  p_request_id uuid,
  p_action_definition jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  player public.characters%rowtype;
  place public.map_landmarks%rowtype;
  location_row public.locations%rowtype;
  wallet public.wallets%rowtype;
  cached public.map_place_action_receipts%rowtype;
  action_definition jsonb;
  time_cost integer;
  mood_effect integer;
  min_money bigint;
  max_money bigint;
  money_delta bigint;
  total_minutes integer;
  action_hour integer;
  schedule_open boolean;
  result jsonb;
  action_label text;
  cooldown_minutes integer;
  last_action_time integer;
  current_action_time integer;
  hunger_gain integer;
begin
  if p_user_id is null or p_request_id is null then raise exception 'INVALID_REQUEST'; end if;
  select * into player from public.characters
    where user_id = p_user_id order by created_at desc limit 1 for update;
  if not found then raise exception 'NO_CHARACTER'; end if;
  select * into cached from public.map_place_action_receipts
    where character_id = player.id and request_id = p_request_id for update;
  if found then
    if cached.landmark_id <> p_landmark_id or cached.action_id <> p_action_id then
      raise exception 'IDEMPOTENCY_CONFLICT';
    end if;
    if cached.response is not null then return cached.response; end if;
  end if;

  select * into place from public.map_landmarks
    where id = p_landmark_id and is_available for share;
  if not found then raise exception 'UNKNOWN_LANDMARK'; end if;
  select rule.definition into action_definition
    from public.map_landmark_actions rule
    where rule.landmark_id = p_landmark_id and rule.id = p_action_id and rule.is_active;
  if not found then raise exception 'UNKNOWN_ACTION'; end if;
  select * into location_row from public.locations
    where id = place.location_id and is_active for share;
  if not found then raise exception 'UNKNOWN_LANDMARK'; end if;
  if player.current_location_id is distinct from place.location_id then raise exception 'NOT_AT_PLACE'; end if;

  if place.min_age >= 18 and not player.is_adult then raise exception 'AGE_RESTRICTED'; end if;
  action_hour := (public._map_schedule_clock()#>>'{clock,hour}')::integer;
  schedule_open := public._map_activity_is_open(action_definition,action_hour);
  if schedule_open is null then raise exception 'INVALID_ACTION_RULE'; end if;
  if not schedule_open then raise exception 'PLACE_CLOSED'; end if;

  if action_definition->>'requirement' = 'Needs a market job' and not exists (
    select 1 from public.character_jobs active_job
    join public.jobs job on job.id = active_job.job_id
    where active_job.character_id = player.id and active_job.is_current
      and (job.location_id = location_row.id or job.slug ilike '%market%'
        or job.place_id in (select id from public.game_places where location_id = location_row.id))
  ) then raise exception 'REQUIREMENT_NOT_MET'; end if;
  if action_definition->>'requirement' not in ('Travel here first', 'Needs a market job') then
    raise exception 'REQUIREMENT_NOT_MET';
  end if;

  cooldown_minutes := coalesce((action_definition->>'cooldown_game_minutes')::integer, 0);
  if cooldown_minutes < 0 or cooldown_minutes > 1440 then raise exception 'INVALID_ACTION_RULE'; end if;
  if cooldown_minutes > 0 then
    current_action_time := player.game_day * 1440 + player.game_time_hour * 60 + player.game_time_minute;
    select ((response#>>'{game_time,day}')::integer * 1440)
      + ((response#>>'{game_time,hour}')::integer * 60)
      + (response#>>'{game_time,minute}')::integer
      into last_action_time
      from public.map_place_action_receipts
      where character_id = player.id and landmark_id = p_landmark_id and action_id = p_action_id
        and response is not null
      order by created_at desc limit 1;
    if last_action_time is not null and current_action_time - last_action_time < cooldown_minutes then
      raise exception 'COOLDOWN';
    end if;
  end if;

  time_cost := (action_definition->>'time_cost_minutes')::integer;
  mood_effect := (action_definition->>'mood_effect')::integer;
  hunger_gain := coalesce((action_definition#>>'{needs_effects,hunger_satisfaction}')::integer, 0);
  min_money := (action_definition#>>'{money_minor,min}')::bigint;
  max_money := (action_definition#>>'{money_minor,max}')::bigint;
  if time_cost not between 0 and 480 or mood_effect not between -20 and 20 or hunger_gain not between 0 and 50
     or min_money > max_money or min_money < -100000 or max_money > 100000 then
    raise exception 'INVALID_ACTION_RULE';
  end if;

  action_label := coalesce(action_definition->>'label', p_action_id);

  -- Timed actions: start a real-time timer and apply effects later in complete_map_timed_action.
  if coalesce(action_definition->>'timed', 'false') = 'true' then
    if player.map_timed_action is not null then
      if player.map_timed_action->>'request_id' = p_request_id::text then
        return jsonb_build_object('action_id', p_action_id, 'status', 'started',
          'label', player.map_timed_action->>'label', 'ends_at', player.map_timed_action->>'ends_at');
      end if;
      raise exception 'ACTIVE_ACTION';
    end if;
    update public.characters set map_timed_action = jsonb_build_object(
        'landmark_id', p_landmark_id,
        'location_id', place.location_id,
        'action_id', p_action_id,
        'request_id', p_request_id::text,
        'label', action_label,
        'ends_at', now() + make_interval(secs => time_cost * 6),
        'time_cost', time_cost,
        'mood_effect', mood_effect,
        'hunger_gain', hunger_gain,
        'money_min', min_money,
        'money_max', max_money),
      updated_at = now()
    where id = player.id returning * into player;
    return jsonb_build_object('action_id', p_action_id, 'status', 'started',
      'label', action_label, 'ends_at', player.map_timed_action->>'ends_at');
  end if;

  money_delta := min_money + floor(random() * (max_money - min_money + 1))::bigint;
  if money_delta > 0 then
    select * into wallet from public.wallets where character_id = player.id for update;
    if not found or wallet.balance < money_delta then raise exception 'INSUFFICIENT_FUNDS'; end if;
    update public.wallets set balance = balance - money_delta,
      total_expenses = total_expenses + money_delta, updated_at = now()
      where id = wallet.id returning * into wallet;
    insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description)
      values (p_user_id, wallet.id, player.id, money_delta, 'expense', 'map_activity', action_label);
  elsif money_delta < 0 then
    select * into wallet from public.wallets where character_id = player.id for update;
    if not found then raise exception 'NO_WALLET'; end if;
    update public.wallets set balance = balance + abs(money_delta),
      total_income = total_income + abs(money_delta), updated_at = now()
      where id = wallet.id returning * into wallet;
    insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description)
      values (p_user_id, wallet.id, player.id, abs(money_delta), 'income', 'map_activity', action_label);
  else
    select * into wallet from public.wallets where character_id = player.id for update;
  end if;

  total_minutes := player.game_time_hour * 60 + player.game_time_minute + time_cost;
  update public.characters set
    game_time_hour = mod(total_minutes / 60, 24),
    game_time_minute = mod(total_minutes, 60),
    game_day = game_day + total_minutes / 1440,
    game_weekday = mod(game_weekday + total_minutes / 1440, 7),
    happiness = greatest(0, least(100, happiness + mood_effect)),
    hunger = greatest(0, least(100, hunger - hunger_gain)),
    updated_at = now()
  where id = player.id returning * into player;
  result := jsonb_build_object(
    'action_id', p_action_id,
    'status', 'complete',
    'message', action_label || ' complete.',
    'balance', coalesce(wallet.balance, 0),
    'happiness', player.happiness,
    'hunger', player.hunger,
    'game_time', jsonb_build_object('hour', player.game_time_hour, 'minute', player.game_time_minute, 'day', player.game_day)
  );
  insert into public.map_place_action_receipts(character_id, request_id, landmark_id, action_id, response)
    values (player.id, p_request_id, p_landmark_id, p_action_id, result)
    on conflict (character_id, request_id) do update set response = excluded.response;
  return result;
end $$;

-- Finishes a timed venue action once its timer has run out. Returns 'running' before then.
create or replace function public.complete_map_timed_action(p_user_id uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  player public.characters%rowtype;
  timer jsonb;
  ends_at timestamptz;
  wallet public.wallets%rowtype;
  money_delta bigint;
  total_minutes integer;
  time_cost integer;
  mood_effect integer;
  hunger_gain integer;
  action_label text;
  result jsonb;
begin
  if p_user_id is null then raise exception 'INVALID_REQUEST'; end if;
  select * into player from public.characters
    where user_id = p_user_id order by created_at desc limit 1 for update;
  if not found then raise exception 'NO_CHARACTER'; end if;
  timer := player.map_timed_action;
  if timer is null then raise exception 'NO_ACTIVE_ACTION'; end if;
  ends_at := (timer->>'ends_at')::timestamptz;
  if now() < ends_at then
    return jsonb_build_object('status', 'running', 'action_id', timer->>'action_id',
      'label', timer->>'label', 'ends_at', timer->>'ends_at');
  end if;

  time_cost := (timer->>'time_cost')::integer;
  mood_effect := (timer->>'mood_effect')::integer;
  hunger_gain := (timer->>'hunger_gain')::integer;
  action_label := timer->>'label';
  money_delta := (timer->>'money_min')::bigint
    + floor(random() * ((timer->>'money_max')::bigint - (timer->>'money_min')::bigint + 1))::bigint;
  if money_delta > 0 then
    select * into wallet from public.wallets where character_id = player.id for update;
    if not found or wallet.balance < money_delta then raise exception 'INSUFFICIENT_FUNDS'; end if;
    update public.wallets set balance = balance - money_delta,
      total_expenses = total_expenses + money_delta, updated_at = now()
      where id = wallet.id returning * into wallet;
    insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description)
      values (p_user_id, wallet.id, player.id, money_delta, 'expense', 'map_activity', action_label);
  elsif money_delta < 0 then
    select * into wallet from public.wallets where character_id = player.id for update;
    if not found then raise exception 'NO_WALLET'; end if;
    update public.wallets set balance = balance + abs(money_delta),
      total_income = total_income + abs(money_delta), updated_at = now()
      where id = wallet.id returning * into wallet;
    insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description)
      values (p_user_id, wallet.id, player.id, abs(money_delta), 'income', 'map_activity', action_label);
  else
    select * into wallet from public.wallets where character_id = player.id for update;
  end if;

  total_minutes := player.game_time_hour * 60 + player.game_time_minute + time_cost;
  update public.characters set
    game_time_hour = mod(total_minutes / 60, 24),
    game_time_minute = mod(total_minutes, 60),
    game_day = game_day + total_minutes / 1440,
    game_weekday = mod(game_weekday + total_minutes / 1440, 7),
    happiness = greatest(0, least(100, happiness + mood_effect)),
    hunger = greatest(0, least(100, hunger - hunger_gain)),
    map_timed_action = null,
    updated_at = now()
  where id = player.id returning * into player;
  result := jsonb_build_object(
    'action_id', timer->>'action_id',
    'status', 'complete',
    'message', action_label || ' complete.',
    'balance', coalesce(wallet.balance, 0),
    'happiness', player.happiness,
    'hunger', player.hunger,
    'game_time', jsonb_build_object('hour', player.game_time_hour, 'minute', player.game_time_minute, 'day', player.game_day)
  );
  insert into public.map_place_action_receipts(character_id, request_id, landmark_id, action_id, response)
    values (player.id, (timer->>'request_id')::uuid, timer->>'landmark_id', timer->>'action_id', result)
    on conflict (character_id, request_id) do update set response = excluded.response;
  return result;
end $$;

-- Stops a running timed venue action without applying any effects.
create or replace function public.cancel_map_timed_action(p_user_id uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  player public.characters%rowtype;
begin
  if p_user_id is null then raise exception 'INVALID_REQUEST'; end if;
  select * into player from public.characters
    where user_id = p_user_id order by created_at desc limit 1 for update;
  if not found then raise exception 'NO_CHARACTER'; end if;
  if player.map_timed_action is null then return jsonb_build_object('status', 'none'); end if;
  update public.characters set map_timed_action = null, updated_at = now() where id = player.id;
  return jsonb_build_object('status', 'cancelled');
end $$;

revoke all on function public._clear_timed_map_action_on_move() from public,anon,authenticated;
revoke all on function public.perform_map_place_action(uuid,text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.perform_map_place_action(uuid,text,text,uuid,jsonb) to service_role;
revoke all on function public.complete_map_timed_action(uuid) from public,anon,authenticated;
grant execute on function public.complete_map_timed_action(uuid) to service_role;
revoke all on function public.cancel_map_timed_action(uuid) from public,anon,authenticated;
grant execute on function public.cancel_map_timed_action(uuid) to service_role;
