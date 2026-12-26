-- Remove the InRide stand: the physical stand location and the two NPC staff
-- who worked there (leftover Okada stand staff). Dependent rows that cascade
-- (NPC relationships, interactions, public encounters) go with the NPCs.

delete from public.location_visits
where location_id = (select id from public.locations where slug = 'inride-stand');

delete from public.map_landmarks
where location_id = (select id from public.locations where slug = 'inride-stand');

delete from public.npc_definitions
where id in ('npc-okada-stand-staff-1', 'npc-okada-stand-staff-2');

delete from public.locations
where slug = 'inride-stand';
