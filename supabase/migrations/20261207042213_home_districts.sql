-- Homes belong to one of the ten districts the player chooses.
-- 1. Every active housing listing gets a copy in each district.
-- 2. Players choose a district (popup on first visit, and again when renting or buying).
-- 3. Shared rooms are removed; their one tenant moves to a private room in Olaiya Junction.
-- 4. The original listings stop being offered, which also fixes enter-home for existing players
--    (their homes sat on the inactive Home Quarter location).

create table if not exists public.home_districts (
  slug text primary key,
  location_id uuid not null unique references public.locations(id),
  sort_order integer not null
);

insert into public.home_districts (slug, location_id, sort_order)
select v.slug, l.id, v.sort_order
from (values
  ('city-centre', 1),
  ('oja-oba', 2),
  ('isale-aro', 3),
  ('ogo-oluwa', 4),
  ('oke-fia', 5),
  ('old-garage', 6),
  ('abere-ring-road', 7),
  ('ota-efun-testing-ground', 8),
  ('riverside', 9),
  ('oke-baale', 10)
) as v(slug, sort_order)
join public.locations l on l.slug = v.slug
on conflict (slug) do nothing;

alter table public.home_districts enable row level security;
drop policy if exists home_districts_read on public.home_districts;
create policy home_districts_read on public.home_districts for select to authenticated using (true);
revoke all on public.home_districts from anon, authenticated;
grant select on public.home_districts to authenticated;

create table if not exists public.character_home_districts (
  character_id uuid primary key references public.characters(id) on delete cascade,
  district_slug text not null references public.home_districts(slug),
  chosen_at timestamptz not null default now()
);

alter table public.character_home_districts enable row level security;
drop policy if exists character_home_districts_own on public.character_home_districts;
create policy character_home_districts_own on public.character_home_districts
  for select to authenticated using (character_id = public._my_character_id());
revoke all on public.character_home_districts from anon, authenticated;
grant select on public.character_home_districts to authenticated;

-- One copy of each active housing listing per district. Slug: housing-<type>-<district>.
insert into public.game_properties (slug, name, description, property_type, location_id, image_url,
  purchase_price, rent_price, rent_period_days, level_required, is_active, metadata, house_type_id,
  svg_x, svg_y)
select
  src.slug || '-' || d.slug,
  src.name, src.description, src.property_type, d.location_id, src.image_url,
  src.purchase_price, src.rent_price, src.rent_period_days, src.level_required, true,
  coalesce(src.metadata, '{}'::jsonb) || jsonb_build_object('district', l.name, 'home_district', d.slug),
  src.house_type_id, src.svg_x, src.svg_y
from public.game_properties src
cross join public.home_districts d
join public.locations l on l.id = d.location_id
where src.slug in ('housing-bungalow', 'housing-duplex', 'housing-mini-flat',
                   'housing-single-room', 'housing-studio-flat')
  and src.is_active
on conflict (slug) do nothing;

-- Existing home tenants move to the same house type in Olaiya Junction. They choose a district
-- on their next visit, which moves the home again. Shared-room tenants get a private room.
update public.player_properties pp
  set property_id = target.id
from public.game_properties src
join public.game_properties target on target.slug = case
    when src.house_type_id = 'shared-room' then 'housing-single-room-city-centre'
    else 'housing-' || src.house_type_id || '-city-centre' end
where pp.property_id = src.id
  and pp.is_active
  and pp.housing_kind = 'home'
  and src.slug in ('housing-bungalow', 'housing-duplex', 'housing-mini-flat',
                   'housing-single-room', 'housing-studio-flat',
                   'housing-shared-room', 'courtyard-starter-room');

-- Originals and shared-room listings stop being offered.
update public.game_properties set is_active = false
  where slug in ('housing-bungalow', 'housing-duplex', 'housing-mini-flat',
                 'housing-single-room', 'housing-studio-flat',
                 'housing-shared-room', 'courtyard-starter-room');

update public.house_types set is_active = false where id = 'shared-room';

-- Shared homes are removed.
drop function if exists public.shared_home_join(uuid, uuid, uuid);
drop function if exists public.shared_home_leave(uuid, uuid);
drop function if exists public.shared_home_state(uuid);
drop table if exists public.shared_home_occupancies;
drop table if exists public.shared_home_placements;
drop table if exists public.shared_home_bed_zones;
drop table if exists public.shared_home_units;
drop trigger if exists z_shared_tenant_space_guard on public.house_placements;
drop function if exists public._shared_tenant_space_guard();

-- Current district and the list of districts for the popup.
create or replace function public.home_district_state()
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  cid uuid := public._my_character_id();
begin
  if auth.uid() is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  return jsonb_build_object(
    'chosenSlug', (select chosen.district_slug from public.character_home_districts chosen where chosen.character_id = cid),
    'districts', coalesce((
      select jsonb_agg(jsonb_build_object('slug', d.slug, 'name', l.name, 'sortOrder', d.sort_order)
        order by d.sort_order)
      from public.home_districts d join public.locations l on l.id = d.location_id
    ), '[]'::jsonb));
end $$;

-- Chooses a district. If the player already has a home, it moves to the same house type there.
create or replace function public.choose_home_district(p_slug text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  cid uuid := public._my_character_id();
  target public.home_districts%rowtype;
  tenancy public.player_properties%rowtype;
  current_type text;
  target_listing uuid;
  moved boolean := false;
begin
  if auth.uid() is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  select * into target from public.home_districts where slug = p_slug;
  if not found then raise exception 'That district is not available'; end if;

  select * into tenancy from public.player_properties
    where character_id = cid and is_active and housing_kind = 'home' for update;
  if found then
    select house_type_id into current_type from public.game_properties where id = tenancy.property_id;
    select g.id into target_listing from public.game_properties g
      where g.house_type_id = current_type and g.location_id = target.location_id and g.is_active
      limit 1;
    if target_listing is null then raise exception 'That house is not available in this district'; end if;
    if target_listing <> tenancy.property_id then
      update public.player_properties set property_id = target_listing where id = tenancy.id;
      moved := true;
    end if;
  end if;

  insert into public.character_home_districts (character_id, district_slug)
    values (cid, p_slug)
    on conflict (character_id) do update set district_slug = excluded.district_slug, chosen_at = now();
  return jsonb_build_object('chosenSlug', p_slug, 'movedHome', moved);
end $$;

revoke all on function public.home_district_state() from public, anon;
grant execute on function public.home_district_state() to authenticated, service_role;
revoke all on function public.choose_home_district(text) from public, anon;
grant execute on function public.choose_home_district(text) to authenticated, service_role;

-- Renting picks the listing in the district the player chose. A district passed here becomes the
-- player's district once the rent succeeds.
drop function if exists public.housing_rent(uuid, text, text);
create or replace function public.housing_rent(p_user_id uuid, p_house_type_id text,
  p_idempotency_key text, p_district_slug text default null)
returns jsonb
language plpgsql security definer set search_path = 'public' as $function$
declare
  response jsonb;
  cid uuid;
  district_slug text;
  listing_id uuid;
  legacy_due timestamptz;
  tenancy public.player_properties%rowtype;
begin
  select id into cid from public.characters where user_id = p_user_id;
  if cid is null then raise exception 'NO_CHARACTER'; end if;
  if exists (select 1 from public.player_properties where character_id = cid and is_active and housing_kind = 'home')
    and not exists (select 1 from public.player_houses where player_id = p_user_id
      and house_type_id = p_house_type_id and status in ('active','overdue')) then
    perform public._audit_house_action(p_user_id, 'housing.rent', p_house_type_id,
      'rejected', 'ALREADY_RENTING', p_idempotency_key);
    return jsonb_build_object('ok', false, 'code', 'ALREADY_RENTING');
  end if;

  district_slug := coalesce(p_district_slug,
    (select chosen.district_slug from public.character_home_districts chosen where chosen.character_id = cid));
  if district_slug is null then
    return jsonb_build_object('ok', false, 'code', 'CHOOSE_DISTRICT');
  end if;
  if not exists (select 1 from public.home_districts where slug = district_slug) then
    raise exception 'That district is not available';
  end if;

  select g.id into listing_id from public.game_properties g
    join public.home_districts d on d.location_id = g.location_id
    where g.house_type_id = p_house_type_id and g.is_active and d.slug = district_slug
    limit 1;
  if listing_id is null then raise exception 'UNKNOWN_PROPERTY'; end if;

  response := public._housing_rent_legacy(p_user_id, p_house_type_id, p_idempotency_key);
  if coalesce((response->>'ok')::boolean, false) = false then return response; end if;

  select * into tenancy from public.player_properties
    where character_id = cid and is_active and housing_kind = 'home' for update;
  if found then
    if tenancy.property_id <> listing_id then raise exception 'ALREADY_RENTING'; end if;
    return response;
  end if;

  select next_rent_due_at into legacy_due from public.player_houses
    where player_id = p_user_id and house_type_id = p_house_type_id
      and status in ('active','overdue') order by created_at desc limit 1;
  insert into public.player_properties(user_id, character_id, property_id, tenure, lease_ends_at)
    values(p_user_id, cid, listing_id, 'rented', legacy_due) returning * into tenancy;
  insert into public.property_rent_cycles(
    player_property_id, character_id, period_start_at, due_at, grace_ends_at,
    rescue_ends_at, amount_minor, status
  ) select tenancy.id, cid, now(), legacy_due, legacy_due + interval '3 days',
    legacy_due + interval '4 days', house.weekly_rent_minor, 'current'
    from public.house_types house where house.id = p_house_type_id;

  insert into public.character_home_districts (character_id, district_slug)
    values (cid, district_slug)
    on conflict (character_id) do update set district_slug = excluded.district_slug, chosen_at = now();
  return response;
end $function$;

revoke all on function public.housing_rent(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.housing_rent(uuid, text, text, text) to service_role;
