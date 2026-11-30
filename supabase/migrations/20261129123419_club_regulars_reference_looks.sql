update public.club_regulars set look = '{"outfit":"panel_mesh_dress"}'::jsonb where id = 'club-precious';
update public.club_regulars set look = '{"outfit":"sequin_mini_dress"}'::jsonb where id = 'club-blessing';
update public.club_regulars set look = '{"outfit":"mesh_tank_leather"}'::jsonb where id = 'club-jaymo';
update public.club_regulars set look = '{"outfit":"silver_sequin_set"}'::jsonb where id = 'club-ruby';
insert into public.club_regulars (id, name, personality, look)
values ('club-kelvin', 'Kelvin', 'Satin shirt, flares, and a smile that makes the floor move.', '{"outfit":"satin_shirt_flares"}'::jsonb)
on conflict (id) do update set name = excluded.name, look = excluded.look;
