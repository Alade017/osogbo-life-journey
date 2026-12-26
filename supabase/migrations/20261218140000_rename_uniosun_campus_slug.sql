-- Rename the UNIOSUN main campus slug from student-district to uniosun-main-campus,
-- remove the old slug everywhere, and point education providers at real map places.
begin;

-- 1. Rewrite every public function that references the old slug, so the education
--    gate and travel/mission logic check the new slug.
do $$
declare r record; d text;
begin
  for r in
    select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and pg_get_functiondef(p.oid) like '%student-district%'
  loop
    d := pg_get_functiondef(r.oid);
    d := replace(d, 'student-district', 'uniosun-main-campus');
    d := replace(d, 'Visit the Student District before enrolling', 'Visit the UNIOSUN Main Campus before enrolling');
    execute d;
  end loop;
end $$;

-- 2. Rename the location row (its visits, workplaces, jobs and map links follow by id).
update locations set slug = 'uniosun-main-campus' where slug = 'student-district';

-- 3. Point education course providers at real places on the map.
update education_courses set provider = 'Campus Learning Centre'
  where provider in ('State Polytechnic', 'Community Polytechnic') and slug in ('bookkeeping', 'solar-installation');
update education_courses set provider = 'PrimeRide' where slug = 'driving-lessons';
update education_courses set provider = 'Campus Computer Shop' where provider = 'Osun Tech Hub';
update education_courses set provider = 'Indigo Threads Fashion' where provider = 'Aro Craft School';
update education_courses set provider = 'Hilltop Kitchen' where provider = 'Iya Mufu Kitchen';

commit;
