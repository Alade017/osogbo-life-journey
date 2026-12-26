-- Restore the UNIOSUN main campus (slug student-district) in Oke-Baale.
-- The campus is needed by Education and the Learning skill; complete_education_course
-- checks for a visit to this slug. Rebuilt from the original seed (drizzle 0002, 0000)
-- and the campus client definition (src/game/uniosun-campus.ts).

begin;

-- 1. Location.
insert into public.locations (
  slug, name, tagline, description, district_type, map_x, map_y, color, type,
  icon, is_active, map_coordinate_mode, interaction_radius_m, canvas_x, canvas_y,
  map_category, sort_order, travel_fare, travel_minutes
)
select
  'student-district',
  'Osun State University Main Campus',
  'UNIOSUN main campus in Oke-Baale',
  'UNIOSUN''s Oke-Baale campus, with the Senate Building and the SET & Engineering Complex.',
  'custom', 50, 50, 'primary', 'custom',
  'graduation-cap', true, 'verified', 50,
  l.canvas_x, l.canvas_y, 'government', 0, 100, 5
from public.locations l
where l.slug = 'lagoon-hotel'
on conflict (slug) do nothing;

-- 2. District: Oke-Baale.
insert into public.map_location_districts (location_id, district_id)
select id, 'oke-baale' from public.locations where slug = 'student-district'
on conflict do nothing;

-- 3. Workplaces (names and categories from the original seed).
insert into public.game_places (slug, location_id, name, category, description, origin, disclosure, sort_order)
select seed.slug, loc.id, seed.name, seed.category, seed.description, 'fictional', null, seed.sort_order
from (values
  ('student-campus', 'Campus Learning Centre', 'education', 'A fictional learning centre for lessons and study.', 1),
  ('student-cyber-cafe', 'Campus Cyber Cafe', 'internet-cafe', 'A fictional student cyber cafe.', 3),
  ('student-library', 'Reading Room Library', 'library', 'A fictional study library for students.', 4),
  ('student-tutorial-centre', 'Bright Steps Tutorial Centre', 'education', 'A fictional tutorial and study centre.', 5),
  ('student-computer-shop', 'Campus Computer Shop', 'electronics', 'A fictional computer and IT shop.', 6)
) as seed(slug, name, category, description, sort_order)
join public.locations loc on loc.slug = 'student-district'
on conflict do nothing;

-- 4. Jobs at the campus workplaces (original seed rows).
insert into public.jobs
  (slug, name, description, salary, energy_cost, required_level, cooldown_minutes, xp_reward, stat_bonus, icon, sort_order, location_id, place_id)
select seed.slug, seed.name, seed.description, seed.salary, seed.energy_cost, seed.required_level,
  seed.cooldown_minutes, seed.xp_reward, seed.stat_bonus, seed.icon, seed.sort_order, loc.id, p.id
from (values
  ('teacher', 'Teacher', 'Teach lessons at a secondary school in the Student District.', 8000, 30, 3, 30, 40, 'intelligence', 'graduation-cap', 6, 'student-campus'),
  ('computer_shop_assistant', 'Computer Shop Assistant', 'Help organize computer products at a fictional IT shop.', 4500, 18, 1, 12, 24, 'social', 'monitor', 37, 'student-computer-shop')
) as seed(slug, name, description, salary, energy_cost, required_level, cooldown_minutes, xp_reward, stat_bonus, icon, sort_order, place_slug)
join public.locations loc on loc.slug = 'student-district'
join public.game_places p on p.slug = seed.place_slug and p.location_id = loc.id
where not exists (select 1 from public.jobs j where j.slug = seed.slug);

-- 5. Map landmark for the campus, in Oke-Baale.
insert into public.map_landmarks (id, district_id, location_id, min_age, is_available)
select 'osogbo-school-of-art', 'oke-baale', loc.id, 0, true
from public.locations loc where loc.slug = 'student-district'
on conflict (id) do update set district_id = excluded.district_id,
  location_id = excluded.location_id, is_available = true;

-- 6. One visit action on the campus landmark.
insert into public.map_landmark_actions (landmark_id, id, definition, sort_order, is_active)
values (
  'osogbo-school-of-art',
  'campus-look-around',
  '{"id":"campus-look-around","label":"Look around campus","verify":false,"open_hours":{"start":7,"end":21},"description":"Spend time on the UNIOSUN campus grounds.","money_minor":{"min":0,"max":0},"mood_effect":1,"requirement":"Travel here first","time_cost_minutes":10}'::jsonb,
  0,
  true
)
on conflict (landmark_id, id) do update set definition = excluded.definition, is_active = true;

-- Verification before commit.
select
  (select count(*) from public.locations where slug = 'student-district' and is_active) as campus_location,
  (select string_agg(district_id, ',') from public.map_location_districts where location_id = (select id from public.locations where slug = 'student-district')) as campus_district,
  (select count(*) from public.game_places where location_id = (select id from public.locations where slug = 'student-district')) as campus_workplaces,
  (select count(*) from public.jobs where location_id = (select id from public.locations where slug = 'student-district')) as campus_jobs,
  (select count(*) from public.map_landmarks where id = 'osogbo-school-of-art') as campus_landmark;

commit;
