-- Olaiya hardware depot and removal of generic places from the town map.
-- Jobs are re-pointed first, because a job's workplace must belong to its location.

-- Oke-Fia stays a district. Barbering and restaurant jobs go to the workplaces that already exist there.
update public.jobs j
  set location_id = (select id from public.locations where slug = 'oke-fia'),
      place_id = (select gp.id from public.game_places gp join public.locations l on l.id = gp.location_id
                  where l.slug = 'oke-fia' and gp.name = 'Sharp Line Barbershop')
  where j.slug in ('apprentice_barber', 'barber_assistant_osogbo');

update public.jobs j
  set location_id = (select id from public.locations where slug = 'oke-fia'),
      place_id = (select gp.id from public.game_places gp join public.locations l on l.id = gp.location_id
                  where l.slug = 'oke-fia' and gp.name = 'Hilltop Kitchen')
  where j.slug = 'restaurant_worker';

-- Jobs at removed places move to the places that stay on the map.
update public.jobs
  set location_id = (select id from public.locations where slug = 'cedar-bank'), place_id = null
  where slug = 'community_bank_teller';

update public.jobs
  set location_id = (select id from public.locations where slug = 'civic-court'), place_id = null
  where slug = 'court_records_assistant';

update public.jobs j
  set location_id = (select id from public.locations where slug = 'oja-oba'),
      place_id = (select gp.id from public.game_places gp join public.locations l on l.id = gp.location_id
                  where l.slug = 'oja-oba' and gp.name = 'Oja Oba Market Stalls')
  where j.slug = 'aiyegbaju_market_trader';

update public.jobs
  set location_id = (select id from public.locations where slug = 'oja-oba'), place_id = null
  where slug = 'town_market_assistant';

update public.jobs
  set location_id = (select id from public.locations where slug = 'art-craft-gallery'), place_id = null
  where slug in ('photographer', 'photographer_assistant');

-- NPCs who work at the removed places move to the place that replaces them.
update public.npc_definitions n
  set work_location_id = (select id from public.locations where slug = m.target)
  from (values
    ('osogbo-bank-district', 'cedar-bank'),
    ('osogbo-high-court', 'civic-court'),
    ('aiyegbaju-market', 'oja-oba'),
    ('town-market', 'oja-oba')
  ) as m(source, target)
  where n.work_location_id = (select id from public.locations where slug = m.source);

-- The Hardware Depot moves to Olaiya Central and gets a new slug.
update public.stall_suppliers
  set slug = 'hardware-depot',
      location_id = (select id from public.locations where slug = 'city-centre')
  where slug = 'town-market-hardware-depot';

-- Remove the map entries for Town market and Mosaic Market. Their rows stay, so history keeps its links.
update public.map_landmarks ml
  set is_available = false
  where ml.location_id in (select id from public.locations where slug in ('town-market', 'aiyegbaju-market'));

update public.locations
  set is_active = false, job_contract_slugs = '{}'
  where slug in ('osogbo-bank-district', 'osogbo-high-court', 'aiyegbaju-market', 'cultural-district', 'town-market');

-- The eight workplaces inside the removed places go.
delete from public.game_places gp
  using public.locations l
  where l.id = gp.location_id
    and l.slug in ('osogbo-bank-district', 'aiyegbaju-market', 'cultural-district')
    and gp.slug in (
      'station-road-community-bank', 'aiyegbaju-textile-stalls', 'aiyegbaju-produce-stalls',
      'cultural-football-field', 'cultural-event-centre', 'cultural-photo-studio',
      'cultural-arts-centre', 'cultural-park'
    );

-- Guard: nothing may still point at a removed place or a removed workplace.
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
  select count(*) into leftover from public.game_places
  where slug in ('station-road-community-bank', 'aiyegbaju-textile-stalls', 'aiyegbaju-produce-stalls',
    'cultural-football-field', 'cultural-event-centre', 'cultural-photo-studio', 'cultural-arts-centre', 'cultural-park');
  if leftover > 0 then
    raise exception 'Removed workplaces still exist: %', leftover;
  end if;
end $$;
