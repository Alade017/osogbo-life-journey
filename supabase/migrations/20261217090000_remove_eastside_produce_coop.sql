-- Remove Eastside Produce Co-op from the map. The landmark, its sort action and
-- the location are switched off rather than deleted, because two player visit
-- rows reference the location and must keep their history.
-- The two NPCs who only work there (Amara and Ayomide Afolabi) move to Oja-Oba Market.

update public.npc_definitions
set work_location_id = (select id from public.locations where slug = 'oja-oba')
where work_location_id = (select id from public.locations where slug = 'eastside-produce-coop');

update public.map_landmark_actions
set is_active = false
where landmark_id = 'eastside-produce-coop';

update public.map_landmarks
set is_available = false
where id = 'eastside-produce-coop';

update public.locations
set is_active = false
where slug = 'eastside-produce-coop';

do $$
begin
  if exists (select 1 from public.map_landmarks where id = 'eastside-produce-coop' and is_available)
     or exists (select 1 from public.locations where slug = 'eastside-produce-coop' and is_active)
     or exists (select 1 from public.npc_definitions n
                join public.locations l on l.id = n.work_location_id
                where l.slug = 'eastside-produce-coop')
     or not exists (select 1 from public.locations where slug = 'oja-oba' and is_active)
  then raise exception 'Eastside removal guard failed'; end if;
end
$$;
