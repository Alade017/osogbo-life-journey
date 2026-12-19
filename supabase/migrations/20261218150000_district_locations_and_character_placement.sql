-- Give the six districts that lost their location rows a district location row,
-- link each to its district, and move characters who were standing on places
-- (not districts) onto their district. Players live in districts; places sit inside them.
begin;

insert into locations (slug, name, type, district_type, map_category, map_x, map_y, canvas_x, canvas_y, color, icon, travel_fare, travel_minutes, is_active, level_required, sort_order, map_coordinate_mode, interaction_radius_m, neighbor_slugs, job_contract_slugs, entry_loops, planned_features) values
('abere-ring-road','Abere & Ring Road','custom','civic','government',45,80,0.45,0.80,'primary','map-pin',200,5,true,0,5,'virtual_game',50,'{}','{}','{social,explore}','{}'),
('isale-aro','Isale-Aro','custom','market','commercial',72,40,0.72,0.40,'primary','map-pin',150,4,true,0,6,'virtual_game',50,'{}','{}','{shop,social,explore}','{}'),
('ogo-oluwa','Ogo-Oluwa','custom','mixed','commercial',84,58,0.84,0.58,'primary','map-pin',200,5,true,0,7,'virtual_game',50,'{}','{}','{shop,social,explore}','{}'),
('oke-baale','Oke-Baale','custom','mixed','education',30,20,0.30,0.20,'primary','map-pin',200,5,true,0,8,'virtual_game',50,'{}','{}','{work,social,explore}','{}'),
('ota-efun-testing-ground','Ota-Efun & Testing Ground','custom','mixed','recreation',28,88,0.28,0.88,'primary','map-pin',250,7,true,0,9,'virtual_game',50,'{}','{}','{social,explore}','{}'),
('riverside','Riverside (Osun Grove Axis)','custom','mixed','water_nature',68,82,0.68,0.82,'primary','map-pin',250,7,true,0,10,'virtual_game',50,'{}','{}','{social,explore}','{}');

insert into map_location_districts (location_id, district_id)
select id, slug from locations
where slug in ('abere-ring-road','isale-aro','ogo-oluwa','oke-baale','ota-efun-testing-ground','riverside');

-- The player's home is in Olaiya.
update characters
  set current_location_id = (select id from locations where slug = 'city-centre'), map_district_id = 'olaiya'
  where id = '1a00e502-da3c-404f-bfcd-5f89e3f92b38';

update characters
  set current_location_id = (select id from locations where slug = 'abere-ring-road'), map_district_id = 'abere-ring-road'
  where current_location_id = (select id from locations where slug = 'civic-court');

update characters
  set current_location_id = (select id from locations where slug = 'oke-baale'), map_district_id = 'oke-baale'
  where current_location_id = (select id from locations where slug = 'lagoon-hotel');

update characters
  set current_location_id = (select id from locations where slug = 'city-centre'), map_district_id = 'olaiya'
  where current_location_id = (select id from locations where slug = 'meridian-bank');

commit;
