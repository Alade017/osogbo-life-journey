-- Each stock depot gets its own place on the city map, next to Market Square, so buying needs the player to be at that depot.
insert into public.locations (
  slug, name, tagline, description, district_type, map_x, map_y, color, planned_features, sort_order,
  travel_fare, travel_minutes, type, icon, is_active, level_required, metadata, map_coordinate_mode,
  interaction_radius_m, canvas_x, canvas_y, map_category, neighbor_slugs, job_contract_slugs, entry_loops
) values
  ('oja-oba-electronics-depot', 'Oja-Oba Electronics Depot', 'Phones, chargers and accessories in bulk',
   'A wholesale depot that supplies phone accessories and electronics to Market Square stalls.',
   'market', 62, 21, 'sun', array['Stock orders','Bulk delivery'], 30,
   60, 2, 'shop', 'map-pin', true, 0,
   jsonb_build_object('origin','fictional','map_role','depot','coordinate_space','normalized_canvas','world_blueprint_version',1),
   'virtual_game', 50, 0.62, 0.21, 'commercial', array['oja-oba'], array[]::text[], array['shop','work']),
  ('oja-oba-drinks-depot', 'Oja-Oba Drinks Depot', 'Cold drinks, sachet water and snacks in bulk',
   'A wholesale depot that supplies drinks and snacks to Market Square food stalls.',
   'market', 56, 24, 'sun', array['Stock orders','Bulk delivery'], 31,
   60, 2, 'shop', 'map-pin', true, 0,
   jsonb_build_object('origin','fictional','map_role','depot','coordinate_space','normalized_canvas','world_blueprint_version',1),
   'virtual_game', 50, 0.56, 0.24, 'commercial', array['oja-oba'], array[]::text[], array['shop','work']),
  ('oja-oba-fabric-mill', 'Oja-Oba Fabric Mill', 'Adire and Ankara cloth in bulk',
   'A wholesale mill that supplies cloth and fabrics to Market Square stalls.',
   'market', 64, 29, 'sun', array['Stock orders','Bulk delivery'], 32,
   60, 2, 'shop', 'map-pin', true, 0,
   jsonb_build_object('origin','fictional','map_role','depot','coordinate_space','normalized_canvas','world_blueprint_version',1),
   'virtual_game', 50, 0.64, 0.29, 'commercial', array['oja-oba'], array[]::text[], array['shop','work'])
on conflict (slug) do nothing;

update public.locations
set neighbor_slugs = neighbor_slugs || array['oja-oba-electronics-depot','oja-oba-drinks-depot','oja-oba-fabric-mill']
where slug = 'oja-oba'
  and not (neighbor_slugs @> array['oja-oba-electronics-depot']);

update public.stall_suppliers s
set location_id = l.id
from public.locations l
where l.slug = s.slug
  and s.slug in ('oja-oba-electronics-depot','oja-oba-drinks-depot','oja-oba-fabric-mill');
