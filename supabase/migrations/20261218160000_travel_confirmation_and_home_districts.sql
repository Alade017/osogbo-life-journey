-- 1. Travel confirms the arrival: the travel result now carries the place the character
--    actually stands in, so the app can check it against the place it selected.
-- 2. Homes and home districts belong to district rows, not to places inside them.
-- 3. The player lives in Ogo-Oluwa.
begin;

do $$
declare d text; n int;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
    where ns.nspname = 'public' and p.proname = 'travel_to_location';
  n := (select count(*) from regexp_matches(d, 'return jsonb_build_object\(''location'', destination\.name,', 'g'));
  if n <> 1 then raise exception 'expected one travel return, found %', n; end if;
  d := replace(d, 'return jsonb_build_object(''location'', destination.name,', 'return jsonb_build_object(''location_id'', destination.id, ''location'', destination.name,');
  execute d;
end $$;

update home_districts hd set location_id = l.id from locations l
  where l.slug = hd.slug and hd.slug in ('ogo-oluwa','isale-aro','abere-ring-road','ota-efun-testing-ground','riverside','oke-baale');

with place_district as (
  select distinct on (location_id) location_id as place_id,
    case when district_id = 'olaiya' then 'city-centre' else district_id end as district_slug
  from map_location_districts order by location_id, district_id
)
update game_properties gp set location_id = target.id
  from place_district pd join locations target on target.slug = pd.district_slug
  where gp.location_id = pd.place_id and gp.house_type_id is not null and gp.location_id <> target.id;

insert into character_home_districts (character_id, district_slug)
  values ('1a00e502-da3c-404f-bfcd-5f89e3f92b38', 'ogo-oluwa')
  on conflict (character_id) do update set district_slug = excluded.district_slug;

update characters set current_location_id = (select id from locations where slug = 'ogo-oluwa'), map_district_id = 'ogo-oluwa'
  where id = '1a00e502-da3c-404f-bfcd-5f89e3f92b38';

commit;
