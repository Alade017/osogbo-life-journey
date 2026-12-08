-- The Okada stand becomes the InRide stand (same place, new name). Sunrise Health Post is removed
-- with its two visit records, its map landmark and the two NPCs who only worked there.
-- Already applied to the live project; these statements are safe to run again.
update public.locations set slug = 'inride-stand', name = 'InRide Stand', updated_at = now()
where slug = 'okada-stand';

delete from public.location_visits where location_id in (select id from public.locations where slug = 'sunrise-health-post');
delete from public.map_landmarks where location_id in (select id from public.locations where slug = 'sunrise-health-post');
delete from public.npc_definitions where id in ('npc-sunrise-health-post-staff-1', 'npc-sunrise-health-post-staff-2');
delete from public.locations where slug = 'sunrise-health-post';
