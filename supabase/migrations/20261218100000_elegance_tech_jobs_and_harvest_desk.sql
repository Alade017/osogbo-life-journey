-- Elegance Tech Hub is the venue stored under location slug harvest-tech-hub. Its workplace and its
-- tech jobs move there from Osogbo School of Art (student-district). The Harvest Tech Support Desk
-- workplace is removed, and its junior software job becomes an Elegance job. The two Harvest NPCs
-- at that location hold the tech jobs, and their roles, topics and routines name Elegance Tech Hub.

-- Step 1: detach the jobs from workplaces so the workplace can change location.
update public.jobs
set place_id = null,
    location_id = (select id from public.locations where slug = 'harvest-tech-hub')
where place_id = (select id from public.game_places where slug = 'elegance-tech-hub')
   or slug = 'junior_software_support';

-- Step 2: the Elegance workplace moves to the Elegance Tech Hub location.
update public.game_places
set location_id = (select id from public.locations where slug = 'harvest-tech-hub')
where slug = 'elegance-tech-hub';

-- Step 3: reattach the eleven tech jobs to the Elegance workplace.
update public.jobs
set place_id = (select id from public.game_places where slug = 'elegance-tech-hub')
where location_id = (select id from public.locations where slug = 'harvest-tech-hub')
  and place_id is null
  and slug in (
    'graphic_designer', 'web_developer', 'device_repair_assistant', 'tech_store_assistant',
    'graphic_design_assistant', 'junior_developer', 'tech_support_assistant', 'computer_assistant',
    'computer_instructor', 'junior_frontend_developer', 'junior_software_support'
  );

-- Step 4: remove the Harvest Tech Support Desk workplace.
delete from public.game_places where slug = 'harvest-support-desk';

-- Step 5: the two Harvest NPCs hold the tech jobs.
update public.npc_definitions
set role = 'tech support assistant',
    topics = array['Elegance Tech Hub', 'tech support assistant']::text[],
    routine = regexp_replace(
      regexp_replace(routine::text, 'technology coordinator', 'tech support assistant', 'gi'),
      'harvest tech hub', 'Elegance Tech Hub', 'gi')::jsonb
where id = 'npc-harvest-tech-hub-staff-1';

update public.npc_definitions
set role = 'junior software support',
    topics = array['Elegance Tech Hub', 'junior software support']::text[],
    routine = regexp_replace(
      regexp_replace(routine::text, 'technical support specialist', 'junior software support', 'gi'),
      'harvest tech hub', 'Elegance Tech Hub', 'gi')::jsonb
where id = 'npc-harvest-tech-hub-staff-2';

-- Guard: the Elegance workplace is at the Elegance location with its eleven jobs, and the Harvest desk is gone.
do $$
declare
  hub_jobs integer;
  left_desk integer;
  mismatched integer;
begin
  select count(*) into hub_jobs
  from public.jobs j
  join public.game_places g on g.id = j.place_id
  join public.locations l on l.id = g.location_id
  where g.slug = 'elegance-tech-hub' and l.slug = 'harvest-tech-hub';
  if hub_jobs <> 11 then raise exception 'Guard: expected 11 Elegance jobs at the Elegance location, found %', hub_jobs; end if;

  select count(*) into left_desk from public.game_places where slug = 'harvest-support-desk';
  if left_desk <> 0 then raise exception 'Guard: Harvest desk still exists'; end if;

  select count(*) into mismatched from public.jobs j join public.game_places g on g.id = j.place_id
  where j.location_id is distinct from g.location_id;
  if mismatched <> 0 then raise exception 'Guard: % jobs in the wrong location', mismatched; end if;
end
$$;
