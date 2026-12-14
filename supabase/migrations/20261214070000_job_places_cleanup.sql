-- Re-point jobs from generic or off-map places to the matching places on the town map.
-- Oke-Fia stays a district; its barbering and restaurant jobs move to the places that host them.

-- Barbering and tailoring: Hair Salon and Tailor (Oja-Oba district).
update public.jobs
  set location_id = (select id from public.locations where slug = 'hair-salon-tailor')
  where slug in ('apprentice_barber', 'barber_assistant_osogbo', 'tailor_apprentice');

-- Restaurant and fast food: Riverside Food Court.
update public.jobs
  set location_id = (select id from public.locations where slug = 'riverside-food-court')
  where slug in ('cook', 'restaurant_cashier', 'restaurant_worker', 'waiter', 'shawarma_cashier');

-- Generic places being removed: their jobs move to the matching places.
update public.jobs
  set location_id = (select id from public.locations where slug = 'cedar-bank')
  where slug = 'community_bank_teller';

update public.jobs
  set location_id = (select id from public.locations where slug = 'civic-court')
  where slug = 'court_records_assistant';

update public.jobs
  set location_id = (select id from public.locations where slug = 'oja-oba')
  where slug in ('aiyegbaju_market_trader', 'town_market_assistant');

update public.jobs
  set location_id = (select id from public.locations where slug = 'art-craft-gallery')
  where slug in ('photographer', 'photographer_assistant');

-- NPCs who work at the removed places move to the matching place.
update public.npc_definitions n
  set work_location_id = (select id from public.locations where slug = m.target)
  from (values
    ('osogbo-bank-district', 'cedar-bank'),
    ('osogbo-high-court', 'civic-court'),
    ('aiyegbaju-market', 'oja-oba'),
    ('town-market', 'oja-oba')
  ) as m(source, target)
  where n.work_location_id = (select id from public.locations where slug = m.source);

-- Remove the generic places from the map. Rows stay so visit and history records keep their links.
update public.locations
  set is_active = false, job_contract_slugs = '{}'
  where slug in ('osogbo-bank-district', 'osogbo-high-court', 'aiyegbaju-market', 'cultural-district', 'town-market');

-- Check: nothing is still linked to a removed place.
do $$
declare
  leftover integer;
begin
  select count(*) into leftover
  from public.jobs j
  join public.locations l on l.id = j.location_id
  where l.slug in ('osogbo-bank-district', 'osogbo-high-court', 'aiyegbaju-market', 'cultural-district', 'town-market');
  if leftover > 0 then
    raise exception 'Jobs still linked to removed places: %', leftover;
  end if;
end $$;
