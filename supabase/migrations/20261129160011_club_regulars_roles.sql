alter table public.club_regulars add column if not exists role text;
alter table public.club_regulars drop constraint if exists club_regulars_role_check;
alter table public.club_regulars add constraint club_regulars_role_check check (role in ('dj','bouncer','waitress','dancer'));
update public.club_regulars set role = 'bouncer' where id = 'club-jaymo';
update public.club_regulars set role = 'dj' where id = 'club-kelvin';
update public.club_regulars set role = 'waitress' where id = 'club-ruby';
update public.club_regulars set role = 'dancer' where id = 'club-precious';
update public.club_regulars set role = 'dancer' where id = 'club-blessing';
