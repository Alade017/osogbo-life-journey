-- Group three: give the 26 unplaced jobs a workplace. Eight attach to workplaces that already exist at
-- their location; eighteen go to twelve new workplace rows. Three places with jobs but no NPCs get one NPC each.
-- Workplace categories avoid "bank" and "atm", which switch on the location's bank buttons.

-- New workplace rows (one per place that had none).
insert into public.game_places (slug, location_id, name, category, description, origin, sort_order)
select v.slug, (select id from public.locations where slug = v.loc), v.name, v.category, v.description, 'fictional', v.sort_order
from (values
  ($q$primeride-sales-floor$q$, $q$car-dealership$q$, $q$PrimeRide Sales Floor$q$, $q$car_sales$q$, $q$A fictional car showroom floor with sales desks and test-drive bays.$q$, 40),
  ($q$cedar-bank-banking-hall$q$, $q$cedar-bank$q$, $q$Cedar Bank Banking Hall$q$, $q$financial_services$q$, $q$A fictional banking hall with customer desks and a finance office.$q$, 41),
  ($q$event-centre-office$q$, $q$central-church$q$, $q$Event Centre Office$q$, $q$event_venue$q$, $q$A fictional booking office for the community event centre.$q$, 42),
  ($q$civic-court-information-desk$q$, $q$civic-court$q$, $q$Civic Court Information Desk$q$, $q$civic_services$q$, $q$A fictional information desk and records room at the civic court.$q$, 43),
  ($q$community-clinic-ward$q$, $q$community-clinic$q$, $q$Community Clinic Ward$q$, $q$clinic$q$, $q$A fictional clinic ward with a reception desk and treatment room.$q$, 44),
  ($q$fire-rescue-watch-room$q$, $q$community-police$q$, $q$Fire and Rescue Watch Room$q$, $q$emergency_services$q$, $q$A fictional watch room with equipment bays and a duty desk.$q$, 45),
  ($q$harvest-support-desk$q$, $q$harvest-tech-hub$q$, $q$Harvest Tech Support Desk$q$, $q$technology$q$, $q$A fictional tech support desk with a workshop bench.$q$, 46),
  ($q$meridian-banking-hall$q$, $q$meridian-bank$q$, $q$Meridian Banking Hall$q$, $q$financial_services$q$, $q$A fictional banking hall with teller counters and an operations room.$q$, 47),
  ($q$electronics-world-shop-floor$q$, $q$post-office-cafe$q$, $q$Electronics World Shop Floor$q$, $q$electronics$q$, $q$A fictional electronics shop floor with display cases and a sales counter.$q$, 48),
  ($q$sports-ground-office$q$, $q$sports-ground$q$, $q$Sports Ground Office$q$, $q$sports$q$, $q$A fictional coordination office overlooking the community sports ground.$q$, 49),
  ($q$town-market-stall-row$q$, $q$town-market$q$, $q$Town Market Stall Row$q$, $q$market$q$, $q$A fictional row of market stalls where traders sell goods.$q$, 50),
  ($q$transit-park-office$q$, $q$transit-park$q$, $q$Transit Park Office$q$, $q$transportation$q$, $q$A fictional transit office with a dispatch board and a helper bay.$q$, 51)
) as v(slug, loc, name, category, description, sort_order);

-- Jobs for the new workplaces.
update public.jobs j
set place_id = g.id
from (values
  ($q$car_sales_assistant$q$, $q$primeride-sales-floor$q$),
  ($q$career_cedar_banking$q$, $q$cedar-bank-banking-hall$q$),
  ($q$cedar_bank_teller$q$, $q$cedar-bank-banking-hall$q$),
  ($q$finance_operations_assistant$q$, $q$cedar-bank-banking-hall$q$),
  ($q$event_coordinator$q$, $q$event-centre-office$q$),
  ($q$civic_information_assistant$q$, $q$civic-court-information-desk$q$),
  ($q$public_service_officer$q$, $q$civic-court-information-desk$q$),
  ($q$clinic_support_assistant$q$, $q$community-clinic-ward$q$),
  ($q$community_health_assistant$q$, $q$community-clinic-ward$q$),
  ($q$fire_safety_officer$q$, $q$fire-rescue-watch-room$q$),
  ($q$junior_software_support$q$, $q$harvest-support-desk$q$),
  ($q$career_meridian_banking$q$, $q$meridian-banking-hall$q$),
  ($q$meridian_bank_teller$q$, $q$meridian-banking-hall$q$),
  ($q$electronics_sales_assistant$q$, $q$electronics-world-shop-floor$q$),
  ($q$sports_ground_coordinator$q$, $q$sports-ground-office$q$),
  ($q$town_market_assistant$q$, $q$town-market-stall-row$q$),
  ($q$logistics_coordinator$q$, $q$transit-park-office$q$),
  ($q$transit_park_helper$q$, $q$transit-park-office$q$)
) as v(job_slug, place_slug)
join public.game_places g on g.slug = v.place_slug
where j.slug = v.job_slug and j.place_id is null;

-- Jobs that fit workplaces already at their location.
update public.jobs j
set place_id = g.id
from (values
  ($q$market_trader$q$, $q$oja-oba-market$q$),
  ($q$barber_assistant_osogbo$q$, $q$oke-fia-barber$q$),
  ($q$restaurant_worker$q$, $q$oke-fia-eatery$q$),
  ($q$driver_rider$q$, $q$old-garage-taxi$q$),
  ($q$mechanic_assistant$q$, $q$old-garage-workshop$q$),
  ($q$career_osun_mall_retail$q$, $q$osun-mall-supermarket$q$),
  ($q$osun_mall_stock_associate$q$, $q$osun-mall-supermarket$q$),
  ($q$junior_frontend_developer$q$, $q$elegance-tech-hub$q$)
) as v(job_slug, place_slug)
join public.game_places g on g.slug = v.place_slug
where j.slug = v.job_slug and j.place_id is null;

-- One NPC each for the three places that had jobs but nobody working there.
insert into public.npc_definitions (id, name, role, personality, home_location_id, work_location_id, interests, topics, routine)
values
  ($q$npc-event-centre-coordinator$q$, $q$Folake Oyelaran$q$, $q$event coordinator$q$, $q$organised$q$, null,
   (select id from public.locations where slug = $q$central-church$q$),
   array[$q$community$q$,$q$events$q$]::text[], array[$q$Community Event Centre$q$,$q$event coordinator$q$]::text[],
   $q$[{"end":8,"place":"home","start":0,"activity":"sleeping"},{"end":12,"place":"work","start":8,"activity":"preparing the event centre for bookings"},{"end":13,"place":"work","start":12,"activity":"taking a lunch break"},{"end":20,"place":"work","start":13,"activity":"coordinating parties as event coordinator at Community Event Centre"},{"end":22,"place":"market","start":20,"activity":"running errands and chatting with neighbors"},{"end":24,"place":"home","start":22,"activity":"resting at home"}]$q$::jsonb),
  ($q$npc-oke-fia-barber-assistant$q$, $q$Segun Bakare$q$, $q$barber assistant$q$, $q$cheerful$q$, null,
   (select id from public.locations where slug = $q$oke-fia$q$),
   array[$q$community$q$,$q$style$q$]::text[], array[$q$Oke-Fia$q$,$q$barber assistant$q$]::text[],
   $q$[{"end":6,"place":"home","start":0,"activity":"sleeping"},{"end":8,"place":"work","start":6,"activity":"preparing the barbershop for the day"},{"end":12,"place":"work","start":8,"activity":"serving customers as barber assistant at Oke-Fia"},{"end":13,"place":"work","start":12,"activity":"taking a lunch break"},{"end":17,"place":"work","start":13,"activity":"handling daily duties as barber assistant at Oke-Fia"},{"end":19,"place":"market","start":17,"activity":"running errands and chatting with neighbors"},{"end":24,"place":"home","start":19,"activity":"resting at home"}]$q$::jsonb),
  ($q$npc-oke-fia-restaurant-worker$q$, $q$Mariam Yusuf$q$, $q$restaurant worker$q$, $q$friendly$q$, null,
   (select id from public.locations where slug = $q$oke-fia$q$),
   array[$q$food$q$,$q$community$q$]::text[], array[$q$Oke-Fia$q$,$q$restaurant worker$q$]::text[],
   $q$[{"end":6,"place":"home","start":0,"activity":"sleeping"},{"end":8,"place":"work","start":6,"activity":"preparing the eatery for the day"},{"end":12,"place":"work","start":8,"activity":"serving customers as restaurant worker at Oke-Fia"},{"end":13,"place":"work","start":12,"activity":"taking a lunch break"},{"end":17,"place":"work","start":13,"activity":"handling daily duties as restaurant worker at Oke-Fia"},{"end":19,"place":"market","start":17,"activity":"running errands and chatting with neighbors"},{"end":24,"place":"home","start":19,"activity":"resting at home"}]$q$::jsonb),
  ($q$npc-sports-ground-coordinator$q$, $q$Femi Adebayo$q$, $q$sports ground coordinator$q$, $q$energetic$q$, null,
   (select id from public.locations where slug = $q$sports-ground$q$),
   array[$q$sport$q$,$q$community$q$]::text[], array[$q$Community sports ground$q$,$q$sports ground coordinator$q$]::text[],
   $q$[{"end":7,"place":"home","start":0,"activity":"sleeping"},{"end":9,"place":"work","start":7,"activity":"setting up the sports ground for the day"},{"end":13,"place":"work","start":9,"activity":"coordinating activities as sports ground coordinator at Community sports ground"},{"end":14,"place":"work","start":13,"activity":"taking a lunch break"},{"end":18,"place":"work","start":14,"activity":"handling daily duties as sports ground coordinator at Community sports ground"},{"end":20,"place":"market","start":18,"activity":"running errands and chatting with neighbors"},{"end":24,"place":"home","start":20,"activity":"resting at home"}]$q$::jsonb);

-- Guard: every job in this migration has its workplace, and each workplace sits at the job's location.
do $$
declare
  unplaced integer;
  mismatched integer;
  new_npcs integer;
begin
  select count(*) into unplaced from public.jobs
  where slug in ($q$car_sales_assistant$q$,$q$career_cedar_banking$q$,$q$cedar_bank_teller$q$,$q$finance_operations_assistant$q$,$q$event_coordinator$q$,$q$civic_information_assistant$q$,$q$public_service_officer$q$,$q$clinic_support_assistant$q$,$q$community_health_assistant$q$,$q$fire_safety_officer$q$,$q$junior_software_support$q$,$q$career_meridian_banking$q$,$q$meridian_bank_teller$q$,$q$electronics_sales_assistant$q$,$q$sports_ground_coordinator$q$,$q$town_market_assistant$q$,$q$logistics_coordinator$q$,$q$transit_park_helper$q$,$q$market_trader$q$,$q$barber_assistant_osogbo$q$,$q$restaurant_worker$q$,$q$driver_rider$q$,$q$mechanic_assistant$q$,$q$career_osun_mall_retail$q$,$q$osun_mall_stock_associate$q$,$q$junior_frontend_developer$q$)
    and place_id is null;
  if unplaced <> 0 then raise exception 'Guard: % jobs still have no workplace', unplaced; end if;

  select count(*) into mismatched from public.jobs j
  join public.game_places g on g.id = j.place_id
  where j.location_id is distinct from g.location_id;
  if mismatched <> 0 then raise exception 'Guard: % jobs point at a workplace in another location', mismatched; end if;

  select count(*) into new_npcs from public.npc_definitions
  where id in ($q$npc-event-centre-coordinator$q$,$q$npc-oke-fia-barber-assistant$q$,$q$npc-oke-fia-restaurant-worker$q$,$q$npc-sports-ground-coordinator$q$);
  if new_npcs <> 4 then raise exception 'Guard: expected 4 new NPCs, found %', new_npcs; end if;
end
$$;
