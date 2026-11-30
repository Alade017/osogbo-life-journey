create or replace function public.list_club_visitors(p_location_id uuid)
returns table(character_id uuid, name text, gender text, appearance jsonb)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, c.name, c.gender, c.appearance::jsonb
  from public.club_visits v
  join public.characters c on c.id = v.character_id
  where auth.uid() is not null
    and v.location_id = p_location_id
    and v.ended_at is null
    and v.expires_at > now()
  order by v.started_at
  limit 40;
$$;
revoke all on function public.list_club_visitors(uuid) from public, anon;
grant execute on function public.list_club_visitors(uuid) to authenticated;
