-- Rename three civic and health locations to match what they are in the game,
-- give each one its jobs, and update the NPCs who work there.
-- Renames: general-hospital -> osun-veterinary-clinic, state-hospital -> osun-specialist-hospital,
-- government-area -> ataoja-police-station.

update public.locations set slug = 'osun-veterinary-clinic' where slug = 'general-hospital';
update public.locations set slug = 'osun-specialist-hospital' where slug = 'state-hospital';
update public.locations set slug = 'ataoja-police-station' where slug = 'government-area';

update public.locations
  set neighbor_slugs = array_replace(array_replace(array_replace(neighbor_slugs,
    'general-hospital','osun-veterinary-clinic'),
    'state-hospital','osun-specialist-hospital'),
    'government-area','ataoja-police-station')
  where neighbor_slugs && array['general-hospital','state-hospital','government-area']::text[];

-- Jobs. Workplace is the location itself (no place rows), like Civic Court.
insert into public.jobs (slug,name,description,salary,energy_cost,required_level,cooldown_minutes,xp_reward,stat_bonus,icon,sort_order,location_id,category,duration_minutes,hunger_cost,thirst_cost,reputation_reward,requirements,metadata,skill_reward_slug,skill_reward_xp,shift_start_hour,shift_end_hour,income_band)
values
  ($q$veterinary_assistant$q$,$q$Veterinary Assistant$q$,$q$Help the vet team check in and care for animals at the fictional veterinary clinic.$q$,6000,20,2,40,14,'career',$q$stethoscope$q$,240,(select id from public.locations where slug = $q$osun-veterinary-clinic$q$),$q$healthcare$q$,240,7,4,0,$q${"skills":{"healthcare":1}}$q$::jsonb,'{}'::jsonb,$q$healthcare$q$,18,8,17,$q$medium$q$),
  ($q$animal_care_attendant$q$,$q$Animal Care Attendant$q$,$q$Feed, wash and settle animals waiting for treatment at the fictional veterinary clinic.$q$,4200,16,1,30,10,'career',$q$paw-print$q$,241,(select id from public.locations where slug = $q$osun-veterinary-clinic$q$),$q$healthcare$q$,180,5,0,0,$q${}$q$::jsonb,'{}'::jsonb,$q$healthcare$q$,8,9,17,$q$low$q$),
  ($q$nurse$q$,$q$Nurse$q$,$q$Care for patients on the ward at the fictional specialist hospital.$q$,9500,24,4,45,20,'career',$q$heart-pulse$q$,242,(select id from public.locations where slug = $q$osun-specialist-hospital$q$),$q$healthcare$q$,240,7,4,0,$q${"skills":{"healthcare":2}}$q$::jsonb,'{}'::jsonb,$q$healthcare$q$,28,8,17,$q$high$q$),
  ($q$clinician$q$,$q$Clinician$q$,$q$Assess and treat patients at the fictional specialist hospital.$q$,14000,26,6,60,26,'career',$q$stethoscope$q$,243,(select id from public.locations where slug = $q$osun-specialist-hospital$q$),$q$healthcare$q$,240,7,4,0,$q${"skills":{"healthcare":3}}$q$::jsonb,'{}'::jsonb,$q$healthcare$q$,34,8,17,$q$high$q$),
  ($q$ward_assistant$q$,$q$Ward Assistant$q$,$q$Support nurses with patient comfort, meals and records on the ward.$q$,5600,20,2,40,14,'career',$q$bed-double$q$,244,(select id from public.locations where slug = $q$osun-specialist-hospital$q$),$q$healthcare$q$,240,7,4,0,$q${"skills":{"healthcare":1}}$q$::jsonb,'{}'::jsonb,$q$healthcare$q$,18,8,17,$q$medium$q$),
  ($q$station_records_clerk$q$,$q$Station Records Clerk$q$,$q$Keep the station's records and case files in order.$q$,7000,18,2,40,14,'career',$q$file-text$q$,245,(select id from public.locations where slug = $q$ataoja-police-station$q$),$q$services$q$,240,7,4,0,$q${"skills":{"communication":1}}$q$::jsonb,'{}'::jsonb,$q$communication$q$,18,8,17,$q$medium$q$),
  ($q$front_desk_officer$q$,$q$Front Desk Officer$q$,$q$Greet visitors and direct them at the fictional police station's public desk.$q$,8000,20,3,45,16,'career',$q$badge-check$q$,246,(select id from public.locations where slug = $q$ataoja-police-station$q$),$q$services$q$,240,7,4,0,$q${"skills":{"communication":2}}$q$::jsonb,'{}'::jsonb,$q$communication$q$,22,8,17,$q$medium$q$);

-- NPC roles, topics and routines follow the renamed places.
update public.npc_definitions set role = $q$veterinary assistant$q$, topics = array[$q$Osun Veterinary Clinic$q$,$q$veterinary assistant$q$]::text[], routine = $q$[{"end":6,"place":"home","start":0,"activity":"sleeping"},{"end":8,"place":"work","start":6,"activity":"preparing osun veterinary clinic for the day"},{"end":12,"place":"work","start":8,"activity":"serving visitors as veterinary assistant at Osun Veterinary Clinic"},{"end":13,"place":"work","start":12,"activity":"taking a lunch break"},{"end":17,"place":"work","start":13,"activity":"handling daily duties as veterinary assistant at Osun Veterinary Clinic"},{"end":19,"place":"market","start":17,"activity":"running errands and chatting with neighbors"},{"end":24,"place":"home","start":19,"activity":"resting at home"}]$q$::jsonb where id = $q$npc-general-hospital-staff-2$q$;
update public.npc_definitions set role = $q$animal care attendant$q$, topics = array[$q$Osun Veterinary Clinic$q$,$q$animal care attendant$q$]::text[], routine = $q$[{"end":6,"place":"home","start":0,"activity":"sleeping"},{"end":8,"place":"work","start":6,"activity":"preparing osun veterinary clinic for the day"},{"end":12,"place":"work","start":8,"activity":"serving visitors as animal care attendant at Osun Veterinary Clinic"},{"end":13,"place":"work","start":12,"activity":"taking a lunch break"},{"end":17,"place":"work","start":13,"activity":"handling daily duties as animal care attendant at Osun Veterinary Clinic"},{"end":19,"place":"market","start":17,"activity":"running errands and chatting with neighbors"},{"end":24,"place":"home","start":19,"activity":"resting at home"}]$q$::jsonb where id = $q$npc-general-hospital-staff-1$q$;
update public.npc_definitions set role = $q$nurse$q$, topics = array[$q$Osun Specialist Hospital$q$,$q$nurse$q$]::text[], routine = $q$[{"end":6,"place":"home","start":0,"activity":"sleeping"},{"end":8,"place":"work","start":6,"activity":"preparing osun specialist hospital for the day"},{"end":12,"place":"work","start":8,"activity":"serving visitors as nurse at Osun Specialist Hospital"},{"end":13,"place":"work","start":12,"activity":"taking a lunch break"},{"end":17,"place":"work","start":13,"activity":"handling daily duties as nurse at Osun Specialist Hospital"},{"end":19,"place":"market","start":17,"activity":"running errands and chatting with neighbors"},{"end":24,"place":"home","start":19,"activity":"resting at home"}]$q$::jsonb where id = $q$npc-state-hospital-staff-1$q$;
update public.npc_definitions set role = $q$clinician$q$, topics = array[$q$Osun Specialist Hospital$q$,$q$clinician$q$]::text[], routine = $q$[{"end":6,"place":"home","start":0,"activity":"sleeping"},{"end":8,"place":"work","start":6,"activity":"preparing osun specialist hospital for the day"},{"end":12,"place":"work","start":8,"activity":"serving visitors as clinician at Osun Specialist Hospital"},{"end":13,"place":"work","start":12,"activity":"taking a lunch break"},{"end":17,"place":"work","start":13,"activity":"handling daily duties as clinician at Osun Specialist Hospital"},{"end":19,"place":"market","start":17,"activity":"running errands and chatting with neighbors"},{"end":24,"place":"home","start":19,"activity":"resting at home"}]$q$::jsonb where id = $q$npc-state-hospital-staff-2$q$;
update public.npc_definitions set role = $q$station records clerk$q$, topics = array[$q$Ataoja Police Station$q$,$q$station records clerk$q$]::text[], routine = $q$[{"end":6,"place":"home","start":0,"activity":"sleeping"},{"end":8,"place":"work","start":6,"activity":"preparing ataoja police station for the day"},{"end":12,"place":"work","start":8,"activity":"serving visitors as station records clerk at Ataoja Police Station"},{"end":13,"place":"work","start":12,"activity":"taking a lunch break"},{"end":17,"place":"work","start":13,"activity":"handling daily duties as station records clerk at Ataoja Police Station"},{"end":19,"place":"market","start":17,"activity":"running errands and chatting with neighbors"},{"end":24,"place":"home","start":19,"activity":"resting at home"}]$q$::jsonb where id = $q$npc-government-area-staff-1$q$;
update public.npc_definitions set role = $q$front desk officer$q$, topics = array[$q$Ataoja Police Station$q$,$q$front desk officer$q$]::text[], routine = $q$[{"end":6,"place":"home","start":0,"activity":"sleeping"},{"end":8,"place":"work","start":6,"activity":"preparing ataoja police station for the day"},{"end":12,"place":"work","start":8,"activity":"serving visitors as front desk officer at Ataoja Police Station"},{"end":13,"place":"work","start":12,"activity":"taking a lunch break"},{"end":17,"place":"work","start":13,"activity":"handling daily duties as front desk officer at Ataoja Police Station"},{"end":19,"place":"market","start":17,"activity":"running errands and chatting with neighbors"},{"end":24,"place":"home","start":19,"activity":"resting at home"}]$q$::jsonb where id = $q$npc-government-area-staff-2$q$;

-- Guard: no location, neighbour, job or NPC still uses the old slugs or names.
do $$
declare
  leftover integer;
begin
  select count(*) into leftover from public.locations
    where slug in ('general-hospital','state-hospital','government-area');
  if leftover > 0 then raise exception 'Old location slugs still exist: %', leftover; end if;
  select count(*) into leftover from public.locations
    where neighbor_slugs && array['general-hospital','state-hospital','government-area']::text[];
  if leftover > 0 then raise exception 'Old neighbour slugs remain: %', leftover; end if;
  select count(*) into leftover from public.jobs j join public.locations l on l.id = j.location_id
    where l.slug in ('osun-veterinary-clinic','osun-specialist-hospital','ataoja-police-station')
      and j.slug in ('veterinary_assistant','animal_care_attendant','nurse','clinician','ward_assistant','station_records_clerk','front_desk_officer');
  if leftover <> 7 then raise exception 'Expected 7 new jobs, found %', leftover; end if;
end $$;
