-- The injured player's look for the accident happening now, so the clinic scene can draw them beside the ambulance.
-- Read-only: returns the name, gender and appearance of the injured character, or null when no accident is on.
create or replace function public.clinic_accident_injured_look()
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  a public.clinic_accidents%rowtype;
  c public.characters%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select * into a from public.clinic_accidents
    where injured_at is not null and now() < injured_at + interval '50 seconds'
    order by injured_at desc
    limit 1;
  if not found then return null; end if;
  select * into c from public.characters where id = a.injured_character_id;
  if not found then return null; end if;
  return jsonb_build_object(
    'accidentId', a.id,
    'characterId', c.id,
    'name', c.name,
    'gender', c.gender,
    'appearance', c.appearance
  );
end $$;

revoke all on function public.clinic_accident_injured_look() from public, anon;
grant execute on function public.clinic_accident_injured_look() to authenticated;
