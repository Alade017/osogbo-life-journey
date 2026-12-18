-- Freedom Park rename, owambe and football events, Oja-Oba market day,
-- the Community Event Centre party venue, and the legacy town_events venues.
--
-- Ordering: this must run BEFORE 20261214071000_hardware_depot_and_place_removal.sql,
-- because market day has to leave the town-market landmark before that landmark
-- is removed. Apply in the same release as the client slug change
-- (neighborhood-play-park -> freedom-park).

-- 1. Event catalogue: allow the new weekend events.
alter table public.city_event_catalog drop constraint city_event_catalog_id_check;
alter table public.city_event_catalog add constraint city_event_catalog_id_check
  check (id = any (array[
    'market-day',
    'riverlight-gathering',
    'weekend-arts',
    'owambe-saturday',
    'owambe-sunday',
    'football-saturday',
    'football-sunday'
  ]::text[]));

-- 2. Market day moves from Town market to Oja-Oba market.
update public.city_event_catalog
set title = 'Oja-Oba Market Day',
    description = 'Meet fictional stallholders and neighbours at the Oja-Oba market.',
    landmark_id = 'oja-oba-market'
where id = 'market-day';

-- Move every stored occurrence, not only upcoming ones, so the town-market
-- landmark has no references left when it is removed.
update public.city_event_occurrences o
set title = c.title,
    description = c.description,
    landmark_id = m.id,
    location_id = m.location_id,
    district_id = m.district_id
from public.city_event_catalog c
join public.map_landmarks m on m.id = c.landmark_id
where c.id = o.event_id
  and o.event_id = 'market-day';

-- 3. New weekend events. Owambe is indoors at the Community Event Centre;
--    football is outdoors on the community sports ground, 16:00-18:00.
insert into public.city_event_catalog
  (id, title, description, landmark_id, weekday, start_hour, end_hour, outdoors, enabled)
values
  ('owambe-saturday', 'Owambe party',
   'A Saturday owambe party at the Community Event Centre. Dance, eat and celebrate with neighbours.',
   'central-church', 5, 14, 23, false, true),
  ('owambe-sunday', 'Owambe party',
   'A Sunday owambe party at the Community Event Centre. Dance, eat and celebrate with neighbours.',
   'central-church', 6, 14, 23, false, true),
  ('football-saturday', 'Community football match',
   'Neighbours play a match on the community sports ground. Come and watch.',
   'sports-ground', 5, 16, 18, true, true),
  ('football-sunday', 'Community football match',
   'Neighbours play a match on the community sports ground. Come and watch.',
   'sports-ground', 6, 16, 18, true, true);

-- Generate the next two weeks of occurrences for the new and moved events.
select public._ensure_city_event_occurrences(now());

-- 4. Party venues. The Community Event Centre hosts player parties, open
--    14:00-23:00. Event centres may now store hours as well as clubs.
--    Town market stops hosting.
alter table public.party_venues drop constraint party_venues_schedule_check;
alter table public.party_venues add constraint party_venues_schedule_check
  check (
    (venue_kind = 'club'
      and opening_hour is not null and closing_hour is not null
      and opening_hour between 0 and 23 and closing_hour between 0 and 23
      and opening_hour <> closing_hour)
    or
    (venue_kind = 'event_center'
      and ((opening_hour is null and closing_hour is null)
        or (opening_hour is not null and closing_hour is not null
          and opening_hour between 0 and 23 and closing_hour between 0 and 23
          and opening_hour <> closing_hour)))
  );

insert into public.party_venues (location_id, venue_kind, is_active, opening_hour, closing_hour)
select l.id, 'event_center', true, 14, 23
from public.locations l
where l.slug = 'central-church'
on conflict (location_id) do update
  set is_active = true, venue_kind = 'event_center', opening_hour = 14, closing_hour = 23;

update public.party_venues pv
set is_active = false
from public.locations l
where l.id = pv.location_id
  and l.slug = 'town-market';

-- 5. Legacy town_events venues that pointed at retired or renamed places.
update public.town_events
set venue = 'Community Event Centre'
where slug = 'neighbourhood-meeting'
  and venue = 'Oke-Fia Hall';

update public.town_events
set venue = 'Community sports ground'
where slug = 'community-football'
  and venue = 'Freedom Park';

-- 6. Freedom Park. The location row keeps its id, so only slug and name change.
update public.locations
set slug = 'freedom-park',
    name = 'Freedom Park'
where slug = 'neighborhood-play-park';

update public.locations
set neighbor_slugs = array_replace(neighbor_slugs, 'neighborhood-play-park', 'freedom-park')
where 'neighborhood-play-park' = any(neighbor_slugs);

-- The landmark id is the primary key and is referenced by several tables, so
-- create the new landmark, repoint references, then remove the old one.
-- location_id is detached first in case it is unique on map_landmarks.
update public.map_landmarks
set location_id = null
where id = 'neighborhood-play-park';

insert into public.map_landmarks (id, district_id, location_id, min_age, is_available, created_at)
select 'freedom-park', 'oke-fia',
       (select id from public.locations where slug = 'freedom-park'),
       min_age, is_available, created_at
from public.map_landmarks
where id = 'neighborhood-play-park';

insert into public.map_landmark_actions (landmark_id, id, definition, sort_order, is_active)
select 'freedom-park', 'freedom-park-football',
       jsonb_set(definition, '{id}', '"freedom-park-football"'),
       sort_order, is_active
from public.map_landmark_actions
where landmark_id = 'neighborhood-play-park'
  and id = 'neighborhood-play-park-football';

update public.city_event_occurrences
set landmark_id = 'freedom-park'
where landmark_id = 'neighborhood-play-park';

update public.map_place_action_receipts
set landmark_id = 'freedom-park',
    action_id = 'freedom-park-football'
where landmark_id = 'neighborhood-play-park';

update public.map_travels
set landmark_id = 'freedom-park'
where landmark_id = 'neighborhood-play-park';

delete from public.map_landmark_actions
where landmark_id = 'neighborhood-play-park';

delete from public.map_landmarks
where id = 'neighborhood-play-park';

-- Freedom Park is live: landmark available, action active.
update public.map_landmarks
set is_available = true
where id = 'freedom-park';

update public.map_landmark_actions
set is_active = true
where landmark_id = 'freedom-park';

-- 7. Retire the east-gate district. Oke-Fia is the correct district for these
--    places (the client already aliases east-gate to oke-fia). Move every
--    reference first, then drop the district row. Distance rows that touch
--    east-gate are removed; oke-fia's own distances are kept.
update public.map_landmarks
set district_id = 'oke-fia'
where district_id = 'east-gate';

update public.map_location_districts
set district_id = 'oke-fia'
where district_id = 'east-gate';

update public.characters
set map_district_id = 'oke-fia'
where map_district_id = 'east-gate';

update public.map_travels
set from_district_id = 'oke-fia'
where from_district_id = 'east-gate';

update public.map_travels
set to_district_id = 'oke-fia'
where to_district_id = 'east-gate';

update public.city_event_occurrences
set district_id = 'oke-fia'
where district_id = 'east-gate';

delete from public.map_district_distances
where from_district_id = 'east-gate'
   or to_district_id = 'east-gate';

delete from public.map_districts
where id = 'east-gate';

-- 8. Guard: fail the migration if any of the above did not land.
do $$
begin
  if exists (select 1 from public.map_landmarks where id = 'neighborhood-play-park')
     or exists (select 1 from public.locations where slug = 'neighborhood-play-park')
     or not exists (select 1 from public.locations where slug = 'freedom-park' and name = 'Freedom Park')
     or not exists (select 1 from public.map_landmark_actions where landmark_id = 'freedom-park' and id = 'freedom-park-football')
     or exists (select 1 from public.city_event_occurrences where landmark_id = 'town-market')
     or exists (select 1 from public.city_event_catalog where landmark_id = 'town-market')
     or (select count(*) from public.city_event_catalog) <> 7
     or exists (select 1 from public.map_districts where id = 'east-gate')
     or exists (select 1 from public.map_landmarks where district_id = 'east-gate')
     or not exists (select 1 from public.map_landmarks where id = 'freedom-park' and district_id = 'oke-fia' and is_available)
     or exists (select 1 from public.map_landmark_actions where landmark_id = 'freedom-park' and id = 'freedom-park-football' and not is_active)
     or exists (select 1 from public.party_venues pv join public.locations l on l.id = pv.location_id
                where l.slug = 'central-church' and pv.venue_kind <> 'event_center')
  then
    raise exception 'Freedom Park and owambe event migration guard failed';
  end if;
end
$$;
