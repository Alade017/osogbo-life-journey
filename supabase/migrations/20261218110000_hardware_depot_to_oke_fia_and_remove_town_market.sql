-- The hardware depot's one supplier moves from Town Market to the Oke-Fia location. Town Market is then
-- removed completely: its visit records, market job, two NPCs, workplace, actions, landmark, district
-- link and location.

update public.stall_suppliers
set location_id = (select id from public.locations where slug = 'oke-fia')
where location_id = (select id from public.locations where slug = 'town-market');

delete from public.location_visits
where location_id = (select id from public.locations where slug = 'town-market');

delete from public.jobs where slug = 'town_market_assistant';

delete from public.npc_definitions where id in ('npc-town-market-staff-1', 'npc-town-market-staff-2');

delete from public.game_places where slug = 'town-market-stall-row';

delete from public.map_landmark_actions where landmark_id = 'town-market';

delete from public.map_landmarks where id = 'town-market';

delete from public.map_location_districts
where location_id = (select id from public.locations where slug = 'town-market');

delete from public.locations where slug = 'town-market';

-- Guard: no Town Market rows remain, and the supplier is at Oke-Fia.
do $$
begin
  if exists (select 1 from public.locations where slug = 'town-market')
     or exists (select 1 from public.map_landmarks where id = 'town-market')
     or exists (select 1 from public.npc_definitions where id in ('npc-town-market-staff-1', 'npc-town-market-staff-2'))
     or exists (select 1 from public.jobs where slug = 'town_market_assistant')
     or exists (select 1 from public.stall_suppliers s join public.locations l on l.id = s.location_id where l.slug = 'town-market')
     or not exists (select 1 from public.stall_suppliers s join public.locations l on l.id = s.location_id where l.slug = 'oke-fia')
  then raise exception 'Town Market removal guard failed'; end if;
end
$$;
