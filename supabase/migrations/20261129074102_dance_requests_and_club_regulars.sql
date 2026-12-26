-- Dancing now needs consent. A player asks another player (or a club regular) to dance.
-- Another player can accept or decline within two minutes; a regular answers at once
-- based on the dress code. Accepted dances give the mood boost; declines and expired
-- requests change nothing. Club wear is a tag on inventory items; a player meets the
-- dress code when at least two club-wear pieces are equipped.

alter table public.inventory_items add column if not exists club_wear boolean not null default false;
update public.inventory_items set club_wear = true
  where slug in ('indigo_adire_shirt', 'charcoal_trousers', 'cream_trainers');

create table if not exists public.club_regulars (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  name text not null,
  personality text not null,
  look jsonb not null default '{}'::jsonb,
  is_active boolean not null default true
);
alter table public.club_regulars enable row level security;
create policy "club regulars readable" on public.club_regulars
  for select to authenticated using (is_active);

insert into public.club_regulars (id, name, personality) values
  ('club-tope', 'Tope', 'The DJ. Warm, teasing, never misses a beat.'),
  ('club-funmi', 'Funmi', 'Regular on the dance floor. Generous with a laugh.'),
  ('club-segun', 'Segun', 'Bartender who knows everyone''s order. Calm under pressure.'),
  ('club-ronke', 'Ronke', 'Stage dancer who joins the floor after midnight. Quick to smile.')
on conflict (id) do nothing;

create table if not exists public.party_dance_requests (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null,
  from_character_id uuid not null references public.characters(id) on delete cascade,
  to_character_id uuid references public.characters(id) on delete cascade,
  regular_id text references public.club_regulars(id),
  location_id uuid not null references public.locations(id),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  note text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  responded_at timestamptz,
  unique (from_character_id, request_id),
  check ((to_character_id is null) <> (regular_id is null))
);
create index if not exists party_dance_requests_to_idx
  on public.party_dance_requests (to_character_id, status, expires_at);
alter table public.party_dance_requests enable row level security;

create or replace function public._dress_code_met(p_character_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select count(*) >= 2
  from public.player_equipment pe
  join public.inventory_items i on i.id = pe.item_id
  where pe.character_id = p_character_id and i.club_wear;
$$;

create or replace function public._dance_request_json(r public.party_dance_requests)
returns jsonb
language sql
stable
set search_path to 'public'
as $$
  select jsonb_build_object(
    'id', r.id,
    'requestId', r.request_id,
    'status', case when r.status = 'pending' and r.expires_at <= now() then 'expired' else r.status end,
    'expiresAt', r.expires_at,
    'note', r.note
  );
$$;

create or replace function public.request_dance_with_player(p_target_character_id uuid, p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  c public.characters%rowtype;
  target public.characters%rowtype;
  v public.club_visits%rowtype;
  tv public.club_visits%rowtype;
  existing public.party_dance_requests%rowtype;
  last_at timestamptz;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null then raise exception 'Request ID is required'; end if;
  if p_target_character_id is null or p_target_character_id = cid then raise exception 'Choose another player to dance with'; end if;
  perform pg_advisory_xact_lock(hashtextextended(cid::text || p_request_id::text, 0));
  select * into existing from public.party_dance_requests
    where from_character_id = cid and request_id = p_request_id;
  if found then return public._dance_request_json(existing); end if;
  select * into c from public.characters where id = cid and user_id = uid for update;
  if not found then raise exception 'Character not found'; end if;
  v := public._party_active_visit(cid);
  if v.id is null or v.location_id is distinct from c.current_location_id then raise exception 'Join the club to dance'; end if;
  select * into target from public.characters where id = p_target_character_id;
  if not found then raise exception 'That player is not here'; end if;
  tv := public._party_active_visit(target.id);
  if tv.id is null or tv.location_id is distinct from c.current_location_id then raise exception 'That player is not in this club'; end if;
  if exists(
    select 1 from public.player_blocks b
    where (b.blocker_character_id = cid and b.blocked_character_id = target.id)
       or (b.blocker_character_id = target.id and b.blocked_character_id = cid)
  ) then raise exception 'That player is unavailable'; end if;
  select last_dance_at into last_at from public.party_dance_cooldowns where character_id = cid;
  if found and last_at > now() - interval '60 seconds' then raise exception 'Rest a moment before dancing again'; end if;
  if exists(
    select 1 from public.party_dance_requests r
    where r.from_character_id = cid and r.to_character_id = target.id
      and r.status = 'pending' and r.expires_at > now()
  ) then raise exception 'Your dance request is still waiting'; end if;
  insert into public.party_dance_cooldowns(character_id, last_dance_at) values (cid, now())
    on conflict (character_id) do update set last_dance_at = excluded.last_dance_at;
  insert into public.party_dance_requests(request_id, from_character_id, to_character_id, location_id, expires_at)
    values (p_request_id, cid, target.id, c.current_location_id, now() + interval '2 minutes')
    returning * into existing;
  return public._dance_request_json(existing);
end
$$;

create or replace function public.respond_to_dance_request(p_id uuid, p_accept boolean)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  r public.party_dance_requests%rowtype;
  sender public.characters%rowtype;
  v public.club_visits%rowtype;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  select * into r from public.party_dance_requests
    where id = p_id and to_character_id = cid for update;
  if not found then raise exception 'That dance request could not be found'; end if;
  if r.status <> 'pending' or r.expires_at <= now() then return public._dance_request_json(r); end if;
  v := public._party_active_visit(cid);
  if v.id is null or v.location_id is distinct from r.location_id then raise exception 'You have left the club'; end if;
  if p_accept then
    select * into sender from public.characters where id = r.from_character_id;
    perform public.apply_party_mood(sender.id, sender.user_id, 5);
    perform public.apply_party_mood(cid, uid, 5);
    update public.party_dance_requests set status = 'accepted', responded_at = now()
      where id = r.id returning * into r;
  else
    update public.party_dance_requests set status = 'declined', note = 'declined', responded_at = now()
      where id = r.id returning * into r;
  end if;
  return public._dance_request_json(r);
end
$$;

create or replace function public.dance_request_status(p_request_id uuid)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $$
  select coalesce(
    (select public._dance_request_json(r) from public.party_dance_requests r
      where r.request_id = p_request_id and r.from_character_id = public._my_character_id()
      limit 1),
    'null'::jsonb
  );
$$;

create or replace function public.list_incoming_dance_requests()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  cid uuid := public._my_character_id();
  v public.club_visits%rowtype;
begin
  if auth.uid() is null or cid is null then return '[]'::jsonb; end if;
  v := public._party_active_visit(cid);
  if v.id is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'fromName', c.name, 'expiresAt', r.expires_at)
      order by r.created_at)
    from public.party_dance_requests r
    join public.characters c on c.id = r.from_character_id
    where r.to_character_id = cid and r.status = 'pending'
      and r.expires_at > now() and r.location_id = v.location_id
  ), '[]'::jsonb);
end
$$;

create or replace function public.request_dance_with_regular(p_regular_id text, p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  c public.characters%rowtype;
  v public.club_visits%rowtype;
  reg public.club_regulars%rowtype;
  existing public.party_dance_requests%rowtype;
  last_at timestamptz;
  mood integer;
  result jsonb;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null then raise exception 'Request ID is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(cid::text || p_request_id::text, 0));
  select * into existing from public.party_dance_requests
    where from_character_id = cid and request_id = p_request_id;
  if found then return public._dance_request_json(existing); end if;
  select * into c from public.characters where id = cid and user_id = uid for update;
  if not found then raise exception 'Character not found'; end if;
  if not public._party_is_venue(c.current_location_id, 'club') then raise exception 'Travel to a club to dance'; end if;
  v := public._party_active_visit(cid);
  if v.id is null or v.location_id is distinct from c.current_location_id then raise exception 'Join the club to dance'; end if;
  select * into reg from public.club_regulars where id = p_regular_id and is_active;
  if not found then raise exception 'That dancer is not here tonight'; end if;
  select last_dance_at into last_at from public.party_dance_cooldowns where character_id = cid;
  if found and last_at > now() - interval '60 seconds' then raise exception 'Rest a moment before dancing again'; end if;
  insert into public.party_dance_cooldowns(character_id, last_dance_at) values (cid, now())
    on conflict (character_id) do update set last_dance_at = excluded.last_dance_at;
  if public._dress_code_met(cid) then
    mood := public.apply_party_mood(cid, uid, 3);
    insert into public.party_dance_requests(request_id, from_character_id, regular_id, location_id, status, expires_at, responded_at)
      values (p_request_id, cid, reg.id, c.current_location_id, 'accepted', now(), now())
      returning * into existing;
    result := public._dance_request_json(existing) || jsonb_build_object('mood', mood);
  else
    insert into public.party_dance_requests(request_id, from_character_id, regular_id, location_id, status, note, expires_at, responded_at)
      values (p_request_id, cid, reg.id, c.current_location_id, 'declined', 'club_wear', now(), now())
      returning * into existing;
    result := public._dance_request_json(existing);
  end if;
  return result;
end
$$;

-- The old direct dance functions gave the mood boost without asking the other player.
drop function if exists public.dance_with_npc(text, uuid);
drop function if exists public.dance_with_player(uuid, uuid);

-- Helpers are internal; the client-facing functions are for signed-in players only.
revoke execute on function public._dress_code_met(uuid) from public, anon, authenticated;
revoke execute on function public._dance_request_json(public.party_dance_requests) from public, anon, authenticated;
revoke execute on function public.request_dance_with_player(uuid, uuid) from public, anon;
revoke execute on function public.respond_to_dance_request(uuid, boolean) from public, anon;
revoke execute on function public.dance_request_status(uuid) from public, anon;
revoke execute on function public.list_incoming_dance_requests() from public, anon;
revoke execute on function public.request_dance_with_regular(text, uuid) from public, anon;
