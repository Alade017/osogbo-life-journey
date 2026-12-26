-- The mosque landmark becomes osogbo-central-mosque, matching its location.
-- The retired central-mosque landmark and its job are removed; its location is switched off.
-- Two NPCs (imam and mosque attendant) are added to the central mosque.

-- 1. Rename the mosque landmark (its primary key), keeping its location.
update public.map_landmarks set location_id = null where id = 'mosque-square';
insert into public.map_landmarks (id, district_id, location_id, min_age, is_available, created_at)
select 'osogbo-central-mosque', district_id,
       (select id from public.locations where slug = 'osogbo-central-mosque'),
       min_age, is_available, created_at
from public.map_landmarks where id = 'mosque-square';
delete from public.map_landmarks where id = 'mosque-square';

-- 2. Remove the retired central-mosque place.
delete from public.jobs where location_id = (select id from public.locations where slug = 'central-mosque');
delete from public.map_landmarks where id = 'central-mosque';
delete from public.map_location_districts where location_id = (select id from public.locations where slug = 'central-mosque');
-- The location stays as a switched-off row: players' visit history references it.
update public.locations set is_active = false where slug = 'central-mosque';

-- 3. Imam and mosque attendant at the central mosque.
insert into public.npc_definitions (id, name, role, personality, home_location_id, work_location_id, interests, topics, routine)
values
  ('npc-lateef-ogunleye', 'Imam Lateef Ogunleye', 'Imam', 'patient',
   (select id from public.locations where slug = 'residential'),
   (select id from public.locations where slug = 'osogbo-central-mosque'),
   array['prayer', 'community', 'local history'],
   array['Prayer times', 'Helping neighbours', 'Osogbo history'],
   '[
     {"start": 5, "end": 6, "place": "work", "activity": "leading dawn prayer"},
     {"start": 6, "end": 12, "place": "work", "activity": "counselling visitors"},
     {"start": 12, "end": 13, "place": "work", "activity": "leading midday prayer"},
     {"start": 13, "end": 17, "place": "work", "activity": "teaching a class"},
     {"start": 17, "end": 19, "place": "work", "activity": "leading evening prayer"},
     {"start": 19, "end": 22, "place": "home", "activity": "family time"},
     {"start": 22, "end": 24, "place": "home", "activity": "resting at home"},
     {"start": 0, "end": 5, "place": "home", "activity": "sleeping"}
   ]'::jsonb),
  ('npc-ibrahim-salami', 'Ibrahim Salami', 'Mosque attendant', 'cheerful',
   (select id from public.locations where slug = 'residential'),
   (select id from public.locations where slug = 'osogbo-central-mosque'),
   array['hospitality', 'gardening', 'people'],
   array['Greeting visitors', 'Mosque upkeep', 'Neighbourhood news'],
   '[
     {"start": 4, "end": 6, "place": "work", "activity": "opening the mosque for dawn"},
     {"start": 6, "end": 12, "place": "work", "activity": "cleaning the prayer hall"},
     {"start": 12, "end": 15, "place": "market", "activity": "buying supplies"},
     {"start": 15, "end": 18, "place": "work", "activity": "helping visitors"},
     {"start": 18, "end": 21, "place": "home", "activity": "family time"},
     {"start": 21, "end": 24, "place": "home", "activity": "resting at home"},
     {"start": 0, "end": 4, "place": "home", "activity": "sleeping"}
   ]'::jsonb);

-- Guard
do $$
begin
  if exists (select 1 from public.map_landmarks where id in ('mosque-square', 'central-mosque'))
     or exists (select 1 from public.locations where slug = 'central-mosque' and is_active)
     or not exists (select 1 from public.map_landmarks where id = 'osogbo-central-mosque' and is_available)
     or (select count(*) from public.npc_definitions where work_location_id = (select id from public.locations where slug = 'osogbo-central-mosque')) < 2
  then raise exception 'Central mosque roles migration guard failed'; end if;
end
$$;
