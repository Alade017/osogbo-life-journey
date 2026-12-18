-- Ten real-life districts; remove legacy locations, Home Quarter and old districts.
-- Standard housing listings move to a surviving place in the same district.
-- Player-facing rows at removed places move to the approved target place.
-- Staff and residents whose workplace is removed are deleted.

begin;

-- 1. Districts: the ten approved districts, names from the town map.
update map_districts set name = v.name
from (values
  ('olaiya', 'Olaiya'),
  ('oja-oba', 'Oja-Oba'),
  ('isale-aro', 'Isale-Aro'),
  ('ogo-oluwa', 'Ogo-Oluwa'),
  ('oke-fia', 'Oke-Fia'),
  ('oke-baale', 'Oke-Baale')
) v(id, name)
where map_districts.id = v.id;

insert into map_districts (id, name, layout_x, layout_y) values
  ('old-garage', 'Old Garage', 300, 780),
  ('abere-ring-road', 'Abere & Ring Road', 900, 780),
  ('ota-efun-testing-ground', 'Ota-Efun & Testing Ground', 0, 1170),
  ('riverside', 'Riverside (Osun Grove Axis)', 600, 1170)
on conflict (id) do nothing;

-- 2. Places to remove, and where their rows move.
create temp table _src on commit drop as
select id, slug from locations
where is_active = false
   or slug in ('student-district', 'abere-ring-road', 'isale-aro', 'oke-baale', 'ota-efun-testing-ground', 'riverside');

create temp table _tgt (src text primary key, dst text) on commit drop;
insert into _tgt (src, dst) values
  ('abere-ring-road', 'civic-court'),
  ('isale-aro', 'old-town-library'),
  ('oke-baale', 'lagoon-hotel'),
  ('ota-efun-testing-ground', 'fuel-and-go'),
  ('riverside', 'riverside-food-court'),
  ('ogo-oluwa', 'osun-mall'),
  ('student-district', 'lagoon-hotel'),
  ('eastside-produce-coop', 'riverside-food-court'),
  ('residential', 'oja-oba');

-- Target location id for each removed place (only where a target is defined).
create temp table _tgt_id on commit drop as
select s.id as src_id, t.id as dst_id
from _src s
join _tgt g on g.src = s.slug
join locations t on t.slug = g.dst;

-- 3. Standard housing listings move to a place in the same district.
-- Home Quarter ('residential') listings are deleted.
-- Standard listings move to the target place. Player-owned listings always move,
-- including Home Quarter listings, which go to Oja-Oba.
update game_properties p
set location_id = t.dst_id
from _tgt_id t
where p.location_id = t.src_id
  and (
    (p.slug like 'housing-%-%' and t.src_id <> (select id from locations where slug = 'residential'))
    or exists (select 1 from player_properties pp where pp.property_id = p.id)
  );

-- Unowned Home Quarter listings are deleted with their place.
delete from game_properties
where location_id in (select id from _src);

-- 4. Homes (home_districts) move to the target place.
update home_districts h
set location_id = t.dst_id
from _tgt_id t
where h.location_id = t.src_id;

-- 5. Shops at removed places are deleted (their game places are removed with them).
delete from shops where location_id in (select id from _src);

-- 6. Player characters and trips move to the target place.
update characters c
set current_location_id = t.dst_id
from _tgt_id t
where c.current_location_id = t.src_id;

update inride_trips x
set pickup_location_id = coalesce((select dst_id from _tgt_id where src_id = x.pickup_location_id), x.pickup_location_id)
where x.pickup_location_id in (select id from _src);

update inride_trips x
set destination_location_id = coalesce((select dst_id from _tgt_id where src_id = x.destination_location_id), x.destination_location_id)
where x.destination_location_id in (select id from _src);

-- 7. Stall suppliers move to the target place.
update stall_suppliers s
set location_id = t.dst_id
from _tgt_id t
where s.location_id = t.src_id;

-- 8. NPCs: delete those whose workplace is removed (staff and residents who work there).
delete from npc_definitions
where work_location_id in (select id from _src);

-- Remaining NPCs whose home was removed now live where they work.
update npc_definitions
set home_location_id = work_location_id
where home_location_id in (select id from _src)
  and work_location_id not in (select id from _src);

-- 9. Player-held jobs at removed places move to approved replacement jobs.
-- If a character already holds the replacement job, keep that row and drop the held duplicate.
delete from character_jobs cj
using jobs j, character_jobs keep
where cj.job_id = j.id and j.slug = 'computer_shop_assistant'
  and keep.character_id = cj.character_id and keep.job_id = (select id from jobs where slug = 'tech_store_assistant');
delete from character_jobs cj
using jobs j, character_jobs keep
where cj.job_id = j.id and j.slug = 'teacher'
  and keep.character_id = cj.character_id and keep.job_id = (select id from jobs where slug = 'computer_instructor');
delete from character_jobs cj
using jobs j, character_jobs keep
where cj.job_id = j.id and j.slug = 'photographer'
  and keep.character_id = cj.character_id and keep.job_id = (select id from jobs where slug = 'event_coordinator');

update character_jobs cj set job_id = (select id from jobs where slug = 'tech_store_assistant')
where cj.job_id = (select id from jobs where slug = 'computer_shop_assistant');
update character_jobs cj set job_id = (select id from jobs where slug = 'computer_instructor')
where cj.job_id = (select id from jobs where slug = 'teacher');
update character_jobs cj set job_id = (select id from jobs where slug = 'event_coordinator')
where cj.job_id = (select id from jobs where slug = 'photographer');

-- Jobs at removed places.
delete from jobs where location_id in (select id from _src);

-- 10. Landmarks at removed locations, with their actions, travel and event rows.
create temp table _lm on commit drop as
select id from map_landmarks where location_id in (select id from _src);

delete from map_landmark_actions where landmark_id in (select id from _lm);
delete from map_place_action_receipts where landmark_id in (select id from _lm);
delete from map_travels where landmark_id in (select id from _lm);
delete from city_event_occurrences where landmark_id in (select id from _lm);
update city_event_catalog set landmark_id = null where landmark_id in (select id from _lm);
delete from map_age_check_logs where landmark_id in (select id from _lm);
delete from map_landmarks where id in (select id from _lm);

-- 11. Visit history at removed locations.
delete from location_visits where location_id in (select id from _src);

-- 12. Activities and messages keep their rows without a location.
update activities set location_id = null where location_id in (select id from _src);
update social_messages set location_id = null where location_id in (select id from _src);

-- 13. Remove the removed locations (cascades game places, billboards, party rows, map_location_districts).
delete from locations where id in (select id from _src);

-- 14. Location to district mapping: the surviving places only.
delete from map_location_districts;

insert into map_location_districts (location_id, district_id)
select l.id, v.district_id
from (values
  ('city-centre', 'olaiya'),
  ('meridian-bank', 'olaiya'),
  ('post-office-cafe', 'olaiya'),
  ('harvest-tech-hub', 'olaiya'),
  ('car-dealership', 'olaiya'),
  ('central-church', 'oke-fia'),
  ('community-police', 'oke-fia'),
  ('state-hospital', 'oke-fia'),
  ('youth-arts-centre', 'oke-fia'),
  ('east-transit-terminal', 'oke-fia'),
  ('oke-fia', 'oke-fia'),
  ('civic-court', 'abere-ring-road'),
  ('general-hospital', 'ota-efun-testing-ground'),
  ('fuel-and-go', 'ota-efun-testing-ground'),
  ('stadium', 'ota-efun-testing-ground'),
  ('government-area', 'old-garage'),
  ('freedom-park', 'old-garage'),
  ('post-office', 'old-garage'),
  ('transit-park', 'old-garage'),
  ('old-garage', 'old-garage'),
  ('community-clinic', 'ogo-oluwa'),
  ('community-pharmacy', 'ogo-oluwa'),
  ('cedar-bank', 'ogo-oluwa'),
  ('osun-mall', 'ogo-oluwa'),
  ('cinema-star', 'ogo-oluwa'),
  ('oja-oba', 'oja-oba'),
  ('osogbo-central-mosque', 'oja-oba'),
  ('oja-oba-drinks-depot', 'oja-oba'),
  ('oja-oba-electronics-depot', 'oja-oba'),
  ('oja-oba-fabric-mill', 'isale-aro'),
  ('hair-salon-tailor', 'isale-aro'),
  ('old-town-library', 'isale-aro'),
  ('art-craft-gallery', 'isale-aro'),
  ('lagoon-hotel', 'oke-baale'),
  ('sports-ground', 'oke-baale'),
  ('lantern-club', 'oke-baale'),
  ('riverside-food-court', 'riverside'),
  ('fish-market', 'riverside'),
  ('osun-festival-grounds', 'riverside')
) v(slug, district_id)
join locations l on l.slug = v.slug;

-- 15. Landmarks and characters follow their location's district.
update map_landmarks m
set district_id = md.district_id
from map_location_districts md
where md.location_id = m.location_id;

update characters c
set map_district_id = md.district_id
from map_location_districts md
where md.location_id = c.current_location_id;

update city_event_occurrences o
set district_id = md.district_id
from map_landmarks m
join map_location_districts md on md.location_id = m.location_id
where o.landmark_id = m.id;

-- 16. Old districts: remove their distance and travel rows, then the districts.
delete from map_district_distances
where from_district_id not in (select id from map_districts where id in ('olaiya','oja-oba','isale-aro','ogo-oluwa','oke-fia','oke-baale','old-garage','abere-ring-road','ota-efun-testing-ground','riverside'))
   or to_district_id not in (select id from map_districts where id in ('olaiya','oja-oba','isale-aro','ogo-oluwa','oke-fia','oke-baale','old-garage','abere-ring-road','ota-efun-testing-ground','riverside'));

delete from map_travels
where from_district_id not in (select id from map_districts where id in ('olaiya','oja-oba','isale-aro','ogo-oluwa','oke-fia','oke-baale','old-garage','abere-ring-road','ota-efun-testing-ground','riverside'))
   or to_district_id not in (select id from map_districts where id in ('olaiya','oja-oba','isale-aro','ogo-oluwa','oke-fia','oke-baale','old-garage','abere-ring-road','ota-efun-testing-ground','riverside'));

delete from map_districts
where id not in ('olaiya','oja-oba','isale-aro','ogo-oluwa','oke-fia','oke-baale','old-garage','abere-ring-road','ota-efun-testing-ground','riverside');

-- Verification before commit.
select
  (select count(*) from map_districts) as districts,
  (select count(*) from locations where is_active) as active_locations,
  (select count(*) from locations where is_active and id not in (select location_id from map_location_districts)) as unmapped_active,
  (select count(*) from locations where slug in (select slug from _src)) as removed_still_present,
  (select count(*) from jobs j left join game_places g on g.id = j.place_id where g.id is null) as jobs_without_place,
  (select count(*) from game_properties) as properties,
  (select count(*) from npc_definitions) as npcs,
  (select count(*) from characters c where c.current_location_id is null or c.map_district_id is null) as characters_unplaced;

rollback;
