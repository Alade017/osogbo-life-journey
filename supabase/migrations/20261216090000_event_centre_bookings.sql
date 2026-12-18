-- Event centre bookings.
-- The Community Event Centre opens every day from 08:00 to midnight (Lagos time).
-- A party is a 3-hour booking. Two bookings cannot overlap at the same venue,
-- and no booking can overlap a city event at that venue (for example owambe).
-- Hosting is checked against the real clock, as city events are.

-- 1. Hours may end at midnight (24).
alter table public.party_venues drop constraint party_venues_schedule_check;
alter table public.party_venues add constraint party_venues_schedule_check
  check (
    (venue_kind = 'club'
      and opening_hour is not null and closing_hour is not null
      and opening_hour between 0 and 23 and closing_hour between 1 and 24
      and opening_hour <> closing_hour)
    or
    (venue_kind = 'event_center'
      and ((opening_hour is null and closing_hour is null)
        or (opening_hour is not null and closing_hour is not null
          and opening_hour between 0 and 23 and closing_hour between 1 and 24
          and opening_hour <> closing_hour)))
  );

-- 2. The Community Event Centre is open every day, 08:00 to midnight.
update public.party_venues pv
set opening_hour = 8, closing_hour = 24, is_active = true
from public.locations l
where l.id = pv.location_id
  and l.slug = 'central-church';

-- 3. Host a party: 3-hour bookings inside opening hours, no overlaps.
create or replace function public.host_party_event(
  p_location_id uuid,
  p_title text,
  p_starts_at timestamptz,
  p_requirements jsonb,
  p_request_id uuid,
  p_event_type text default 'owambe_party',
  p_aso_ebi_colour text default null,
  p_ends_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  c public.characters%rowtype;
  e public.party_events%rowtype;
  req jsonb;
  result jsonb;
  req_count integer;
  closes timestamptz;
  v_open integer;
  v_close integer;
  v_day timestamp;
  open_at timestamptz;
  close_at timestamptz;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null then raise exception 'Request ID is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(cid::text || p_request_id::text, 0));
  select er.result into result from public.economy_request_results er
    where er.character_id = cid and er.request_id = p_request_id and er.operation = 'party_host_event';
  if found then return result; end if;
  select * into c from public.characters where id = cid and user_id = uid for update;
  if not found then raise exception 'Character not found'; end if;
  if not public._party_is_venue(p_location_id, 'event_center') then raise exception 'Choose an event center to host at'; end if;
  if char_length(coalesce(p_title, '')) not between 3 and 60 then raise exception 'Give the event a title of 3 to 60 characters'; end if;
  if p_event_type not in ('owambe_party', 'naming_ceremony', 'traditional_wedding', 'chieftaincy_coronation', 'osun_festival') then
    raise exception 'Choose an event type from the list';
  end if;
  if p_aso_ebi_colour is not null and char_length(trim(p_aso_ebi_colour)) not between 2 and 40 then
    raise exception 'Aso Ebi colour must be 2 to 40 characters';
  end if;
  if p_starts_at is null or p_starts_at <= now() or p_starts_at > now() + interval '24 hours' then
    raise exception 'Events must start within the next 24 hours';
  end if;

  -- Every booking is 3 hours.
  closes := p_starts_at + interval '3 hours';
  if p_ends_at is not null and p_ends_at <> closes then
    raise exception 'Event centre bookings are 3 hours long';
  end if;

  -- The booking must sit inside the venue's opening hours on that Lagos day.
  select pv.opening_hour, pv.closing_hour into v_open, v_close
    from public.party_venues pv where pv.location_id = p_location_id and pv.is_active;
  if not found or v_open is null or v_close is null then raise exception 'This venue has no booking hours'; end if;
  v_day := date_trunc('day', p_starts_at at time zone 'Africa/Lagos');
  open_at := (v_day + make_interval(hours => v_open)) at time zone 'Africa/Lagos';
  close_at := (v_day + make_interval(hours => v_close)) at time zone 'Africa/Lagos';
  if p_starts_at < open_at or closes > close_at then
    raise exception 'Bookings run from %:00 to %:00 (Lagos time), 3 hours at a time',
      lpad(v_open::text, 2, '0'), lpad((v_close % 24)::text, 2, '0');
  end if;

  -- One booking at a time per venue, and no city event at the same time.
  perform pg_advisory_xact_lock(hashtextextended('party-venue:' || p_location_id::text, 0));
  if exists (
    select 1 from public.party_events pe
    where pe.location_id = p_location_id and pe.status = 'scheduled'
      and tstzrange(pe.starts_at, pe.ends_at, '[)') && tstzrange(p_starts_at, closes, '[)')
  ) then
    raise exception 'That time is already booked at this event centre';
  end if;
  if exists (
    select 1 from public.city_event_occurrences o
    where o.location_id = p_location_id
      and tstzrange(o.starts_at, o.ends_at, '[)') && tstzrange(p_starts_at, closes, '[)')
  ) then
    raise exception 'An event is on at this event centre at that time';
  end if;

  if jsonb_typeof(p_requirements) <> 'array' then raise exception 'Requirements must be a list'; end if;
  req_count := jsonb_array_length(p_requirements);
  if req_count < 1 or req_count > 5 then raise exception 'Add between 1 and 5 requirements'; end if;
  insert into public.party_events(user_id, host_character_id, location_id, title, starts_at, ends_at, event_type, aso_ebi_colour)
    values (uid, cid, p_location_id, trim(p_title), p_starts_at, closes, p_event_type,
            nullif(trim(coalesce(p_aso_ebi_colour, '')), ''))
    returning * into e;
  for req in select * from jsonb_array_elements(p_requirements) loop
    if req->>'kind' not in ('drink', 'guest') then raise exception 'Requirement kind must be drink or guest'; end if;
    if coalesce(req->>'item_or_role', '') = '' then raise exception 'Each requirement needs an item or role'; end if;
    if req->>'kind' = 'drink' and not exists (select 1 from public.party_drinks d where d.slug = req->>'item_or_role' and d.is_active) then
      raise exception 'Unknown drink requirement';
    end if;
    insert into public.party_event_requirements(event_id, kind, item_or_role, quantity)
      values (e.id, req->>'kind', req->>'item_or_role', (req->>'quantity')::integer);
  end loop;
  result := jsonb_build_object('event_id', e.id, 'starts_at', e.starts_at, 'ends_at', e.ends_at,
    'event_type', e.event_type, 'aso_ebi_colour', e.aso_ebi_colour);
  insert into public.economy_request_results(character_id, request_id, operation, result)
    values (cid, p_request_id, 'party_host_event', result);
  return result;
end
$function$;

-- 4. Guard
do $$
begin
  if not exists (select 1 from public.party_venues pv join public.locations l on l.id = pv.location_id
                 where l.slug = 'central-church' and pv.opening_hour = 8 and pv.closing_hour = 24 and pv.is_active)
  then raise exception 'Event centre booking migration guard failed'; end if;
end
$$;
