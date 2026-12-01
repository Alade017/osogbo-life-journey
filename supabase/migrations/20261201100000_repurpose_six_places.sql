-- Repurpose six fictional places. Only fuel-station is renamed (to car-dealership); the other slugs are unchanged.
-- Primeride replaces both dealerships: fuel-station is renamed to car-dealership, and
-- cinema-event-hall is retired (deactivated, not deleted). Its event-hall role moves to the
-- Community Event Centre (central-church).
-- None of these places has players, services, shops or shop items today, so only names, types,
-- descriptions and jobs change.

update public.locations set slug = 'car-dealership', name = 'Primeride', type = 'shop',
  description = 'A fictional car dealership selling standard and exotic cars. It is not a real business.'
  where slug = 'fuel-station';

update public.locations set is_active = false where slug = 'cinema-event-hall';

update public.locations set name = 'Electronics World', type = 'shop',
  description = 'A fictional electronics store for phones, computers and home devices. It is not a real business.'
  where slug = 'post-office-cafe';

update public.locations set name = 'Fire and Rescue Station', type = 'government',
  description = 'A fictional fire and rescue station for public safety information. It is not a real emergency service.'
  where slug = 'community-police';

update public.locations set name = 'Islamic Learning Centre', type = 'school',
  description = 'A fictional Islamic learning centre for classes and community study.'
  where slug = 'central-mosque';

update public.locations set name = 'Community Event Centre', type = 'entertainment',
  description = 'A fictional community event centre for town gatherings and celebrations.'
  where slug = 'central-church';

-- Replace the safety guide at the station (no character has it as a job) and add one job per place.
delete from public.jobs where slug = 'community_safety_guide';

insert into public.jobs (slug, name, description, salary, energy_cost, required_level, cooldown_minutes,
  xp_reward, category, duration_minutes, location_id, shift_start_hour, shift_end_hour,
  skill_reward_slug, skill_reward_xp, income_band, is_available)
select v.slug, v.name, v.description, v.salary, v.energy_cost, 1, 30, 10, v.category, 30, l.id,
  9, 17, 'communication', 8, 'low', true
from (values
  ('car_sales_assistant', 'Car Sales Assistant',
    'Help customers choose and test-drive standard and exotic cars at Primeride.', 3600, 16, 'retail', 'car-dealership'),
  ('electronics_sales_assistant', 'Electronics Sales Assistant',
    'Demonstrate phones, computers and devices at Electronics World.', 3600, 16, 'retail', 'post-office-cafe'),
  ('fire_safety_officer', 'Fire Safety Officer',
    'Give safety talks and check emergency equipment at the Fire and Rescue Station.', 3600, 16, 'security', 'community-police'),
  ('learning_assistant', 'Learning Assistant',
    'Support students in classes at the Islamic Learning Centre.', 3600, 16, 'education', 'central-mosque'),
  ('event_coordinator', 'Event Coordinator',
    'Plan and run town gatherings at the Community Event Centre.', 3600, 16, 'entertainment', 'central-church')
) as v(slug, name, description, salary, energy_cost, category, loc_slug)
join public.locations l on l.slug = v.loc_slug
on conflict (slug) do nothing;
