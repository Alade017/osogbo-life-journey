# NPC residential housing: database integration

Status: **design and migration SQL proposal only**. This file is not an applied migration. The current production schema was inspected on 2026-12-19. No database DDL or data was changed.

## Existing database facts

- `game_properties` is the active property catalogue and already has `location_id`, `house_type_id`, `purchase_price`, and JSONB `metadata`.
- `map_location_districts` is the canonical location-to-district mapping. It has one row per location. Do not infer district IDs from display names or legacy `metadata.home_district`.
- `house_types` owns the shared house catalogue and slot definitions.
- `content_items`, `home_items`, `player_houses`, and `house_placements` are player-home systems. NPC housing must not write to those player-owned tables.
- The live catalogue currently has 59 `game_properties` rows (51 active), including 50 active purchasable residential listings: 10 each for `bungalow`, `duplex`, `mini-flat`, `single-room`, and `studio-flat`.
- **Zero** active residential listings have `metadata.residential_compound`, and no property-to-compound mapping table exists yet. Existing listings therefore cannot safely be assigned to a compound.
- `map_location_districts` currently maps 46 locations. `npc_definitions` contains 60 rows, but only 4 have `home_location_id`; the generated in-game population therefore cannot be assumed to be identical to the database NPC catalogue.
- The current catalogue has no NPC household, compound registry, NPC residence, NPC fixture, or NPC residence access tables.

## Proposed data model

The model deliberately separates:
1. authored neighbourhood compounds and their scene coordinates;
2. a property listing's verified mapping to one compound;
3. an NPC household and current residence;
4. real fixture placements and rest stations;
5. access authorization;
6. purchase audit/idempotency.

The client reads a safe scene-data view. Writes and purchases are performed by a trusted server/Edge Function using the service role. Never put the service-role key in the browser.

## Migration SQL proposal

Create the migration with the Supabase CLI in the repository's normal migration workflow, review the generated filename, then move this SQL into that generated migration. Do not apply this document directly to production.

```sql
-- The current canonical district relation has RLS enabled but no authenticated
-- SELECT policy. The NPC offer reader needs this read-only mapping.
grant select on public.map_location_districts to authenticated;
create policy map_location_districts_read_for_game
  on public.map_location_districts for select to authenticated
  using (true);

create table public.npc_residential_compounds (
  id uuid primary key default gen_random_uuid(),
  compound_id text generated always as (
    district_id || ':' || scene_slug || ':' || obstacle_id
  ) stored unique,
  location_id uuid not null references public.locations(id) on delete restrict,
  district_id text not null references public.map_districts(id) on delete restrict,
  scene_slug text not null check (length(btrim(scene_slug)) > 0),
  obstacle_id text not null check (length(btrim(obstacle_id)) > 0),
  lot_id uuid not null default gen_random_uuid() unique,
  is_active boolean not null default true,
  metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (location_id, scene_slug, obstacle_id)
);

create index npc_residential_compounds_district_active_idx
  on public.npc_residential_compounds (district_id, is_active);

create table public.game_property_residential_compounds (
  property_id uuid primary key
    references public.game_properties(id) on delete restrict,
  compound_id text not null unique
    references public.npc_residential_compounds(compound_id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.npc_households (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.npc_household_members (
  household_id uuid not null
    references public.npc_households(id) on delete cascade,
  npc_id text not null check (length(btrim(npc_id)) > 0),
  member_role text not null default 'resident'
    check (member_role in ('owner', 'resident', 'dependent')),
  created_at timestamptz not null default now(),
  primary key (household_id, npc_id),
  unique (npc_id)
);

create unique index npc_household_one_owner
  on public.npc_household_members (household_id)
  where member_role = 'owner';

create table public.npc_residences (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null
    references public.npc_households(id) on delete restrict,
  compound_id uuid not null
    references public.npc_residential_compounds(id) on delete restrict,
  property_id uuid unique
    references public.game_properties(id) on delete restrict,
  house_type_id text not null
    references public.house_types(id) on delete restrict,
  status text not null default 'active'
    check (status in ('active', 'vacant', 'inactive')),
  moved_in_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index npc_residences_one_active_per_compound
  on public.npc_residences (compound_id)
  where status = 'active';

create unique index npc_residences_one_active_per_household
  on public.npc_residences (household_id)
  where status = 'active';

create index npc_residences_household_status_idx
  on public.npc_residences (household_id, status);

create table public.npc_residence_access (
  residence_id uuid not null
    references public.npc_residences(id) on delete cascade,
  npc_id text not null check (length(btrim(npc_id)) > 0),
  access_level text not null default 'resident'
    check (access_level in ('owner', 'resident', 'guest', 'service')),
  created_at timestamptz not null default now(),
  primary key (residence_id, npc_id)
);

-- Owner/resident access must correspond to household membership. Guests and service
-- visitors may be granted temporary access without joining the household.
create function public.validate_npc_residence_access()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  residence_household uuid;
  household_role text;
begin
  select household_id into residence_household
  from public.npc_residences
  where id = new.residence_id and status = 'active';

  if not found then
    raise exception 'NPC_RESIDENCE_NOT_ACTIVE';
  end if;

  if new.access_level in ('owner', 'resident') then
    select member_role into household_role
    from public.npc_household_members
    where household_id = residence_household and npc_id = new.npc_id;

    if not found then
      raise exception 'NPC_RESIDENCE_ACCESS_REQUIRES_HOUSEHOLD_MEMBERSHIP';
    end if;

    if new.access_level = 'owner' and household_role <> 'owner' then
      raise exception 'NPC_RESIDENCE_OWNER_ROLE_MISMATCH';
    end if;
  end if;
  return new;
end;
$$;

create trigger npc_residence_access_validate
before insert or update of residence_id, npc_id, access_level
on public.npc_residence_access
for each row execute function public.validate_npc_residence_access();

create table public.npc_residence_fixtures (
  id uuid primary key default gen_random_uuid(),
  residence_id uuid not null
    references public.npc_residences(id) on delete cascade,
  item_id text not null
    references public.content_items(id) on delete restrict,
  slot_id text not null check (length(btrim(slot_id)) > 0),
  fixture_kind text not null
    check (fixture_kind in ('bed', 'seat', 'fixture')),
  access_mode text not null default 'private'
    check (access_mode in ('private', 'shared')),
  facing_deg numeric(6,2) not null default 0
    check (facing_deg >= 0 and facing_deg < 360),
  floor smallint not null default 0 check (floor in (0, 1)),
  x_percent numeric(5,2) not null check (x_percent between 0 and 100),
  y_percent numeric(5,2) not null check (y_percent between 0 and 100),
  approach_x_percent numeric(5,2) not null
    check (approach_x_percent between 0 and 100),
  approach_y_percent numeric(5,2) not null
    check (approach_y_percent between 0 and 100),
  rotation_deg numeric(6,2) not null default 0
    check (rotation_deg >= 0 and rotation_deg < 360),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (residence_id, floor, slot_id)
);

create index npc_residence_fixtures_active_idx
  on public.npc_residence_fixtures (residence_id, floor)
  where is_active = true;

-- Durable NPC economy state is separate from player wallets and player transactions.
-- Seed this table from the authoritative NPC economy initialization service.
create table public.npc_economy_accounts (
  npc_id text primary key check (length(btrim(npc_id)) > 0),
  home_district_id text not null references public.map_districts(id) on delete restrict,
  cash_minor bigint not null default 0 check (cash_minor >= 0),
  savings_minor bigint not null default 0 check (savings_minor >= 0),
  essential_reserve_minor bigint not null default 0 check (essential_reserve_minor >= 0),
  total_expenses_minor bigint not null default 0 check (total_expenses_minor >= 0),
  last_game_minute bigint not null default 0 check (last_game_minute >= 0),
  updated_at timestamptz not null default now()
);

create table public.npc_residence_purchases (
  id uuid primary key default gen_random_uuid(),
  npc_id text not null check (length(btrim(npc_id)) > 0),
  property_id uuid not null
    references public.game_properties(id) on delete restrict,
  residence_id uuid not null
    references public.npc_residences(id) on delete restrict,
  idempotency_key text not null
    check (length(idempotency_key) between 16 and 128),
  purchase_price_minor bigint not null check (purchase_price_minor > 0),
  game_minute bigint not null check (game_minute >= 0),
  created_at timestamptz not null default now(),
  unique (npc_id, idempotency_key),
  unique (property_id)
);

-- Validate that a compound's location belongs to its declared district.
create function public.validate_npc_residential_compound()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if not exists (
    select 1
    from public.map_location_districts m
    where m.location_id = new.location_id
      and m.district_id = new.district_id
  ) then
    raise exception 'RESIDENTIAL_COMPOUND_DISTRICT_MISMATCH';
  end if;
  return new;
end;
$$;

create trigger npc_residential_compound_validate
before insert or update of location_id, district_id
on public.npc_residential_compounds
for each row execute function public.validate_npc_residential_compound();

-- Validate that a listing and its assigned compound are in the same district/location.
create function public.validate_game_property_residential_compound()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  property_location uuid;
  property_district text;
  compound_location uuid;
  compound_district text;
begin
  select gp.location_id, m.district_id
    into property_location, property_district
  from public.game_properties gp
  join public.map_location_districts m on m.location_id = gp.location_id
  where gp.id = new.property_id
    and gp.is_active = true
    and gp.house_type_id is not null;

  if not found then
    raise exception 'PROPERTY_LISTING_NOT_HOUSABLE';
  end if;

  select c.location_id, c.district_id
    into compound_location, compound_district
  from public.npc_residential_compounds c
  where c.compound_id = new.compound_id
    and c.is_active = true;

  if not found
    or property_location <> compound_location
    or property_district <> compound_district then
    raise exception 'PROPERTY_COMPOUND_LOCATION_MISMATCH';
  end if;
  return new;
end;
$$;

create trigger game_property_residential_compound_validate
before insert or update of property_id, compound_id
on public.game_property_residential_compounds
for each row execute function public.validate_game_property_residential_compound();

-- A residence must match the listing's house type and the property's verified compound.
create function public.validate_npc_residence()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  mapped_compound text;
  mapped_house_type text;
begin
  if new.property_id is null then
    if not exists (
      select 1 from public.npc_residential_compounds c
      where c.id = new.compound_id and c.is_active = true
    ) then
      raise exception 'RESIDENTIAL_COMPOUND_NOT_ACTIVE';
    end if;
    return new;
  end if;

  select m.compound_id, gp.house_type_id
    into mapped_compound, mapped_house_type
  from public.game_property_residential_compounds m
  join public.game_properties gp on gp.id = m.property_id
  where m.property_id = new.property_id
    and gp.is_active = true;

  if not found
    or mapped_compound <> (
      select c.compound_id from public.npc_residential_compounds c
      where c.id = new.compound_id
    )
    or mapped_house_type <> new.house_type_id then
    raise exception 'NPC_RESIDENCE_PROPERTY_MAPPING_MISMATCH';
  end if;
  return new;
end;
$$;

create trigger npc_residence_validate
before insert or update of property_id, compound_id, house_type_id
on public.npc_residences
for each row execute function public.validate_npc_residence();

-- Rest stations are only actual placed furniture in a valid house slot.
create function public.validate_npc_residence_fixture()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  residence_house_type text;
  item_slot_type text;
begin
  select r.house_type_id, ci.slot_type
    into residence_house_type, item_slot_type
  from public.npc_residences r
  join public.content_items ci on ci.id = new.item_id and ci.is_active = true
  where r.id = new.residence_id and r.status = 'active'
    and ci.category = 'furniture';

  if not found then
    raise exception 'NPC_RESIDENCE_FIXTURE_NOT_AVAILABLE';
  end if;

  if not exists (
    select 1
    from public.house_types h,
         jsonb_array_elements(h.slots) slot
    where h.id = residence_house_type
      and slot->>'id' = new.slot_id
      and slot->>'slot_type' = item_slot_type
  ) then
    raise exception 'NPC_RESIDENCE_FIXTURE_SLOT_MISMATCH';
  end if;

  if new.floor >= (
    select h.floors from public.house_types h where h.id = residence_house_type
  ) then
    raise exception 'NPC_RESIDENCE_FIXTURE_FLOOR_UNAVAILABLE';
  end if;

  if (new.fixture_kind = 'bed' and item_slot_type <> 'bed')
    or (new.fixture_kind = 'seat' and item_slot_type <> 'seat') then
    raise exception 'NPC_RESIDENCE_REST_STATION_KIND_MISMATCH';
  end if;
  return new;
end;
$$;

create trigger npc_residence_fixture_validate
before insert or update of residence_id, item_id, slot_id, fixture_kind, floor
on public.npc_residence_fixtures
for each row execute function public.validate_npc_residence_fixture();

-- Server-only purchase transaction. It never touches player wallets or player properties.
create function public.npc_purchase_residence(
  p_npc_id text,
  p_property_id uuid,
  p_idempotency_key text,
  p_game_minute bigint
)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  account public.npc_economy_accounts%rowtype;
  prior public.npc_residence_purchases%rowtype;
  household_member public.npc_household_members%rowtype;
  current_residence public.npc_residences%rowtype;
  property_row record;
  current_house record;
  cash_spend bigint;
  savings_spend bigint;
  next_residence public.npc_residences%rowtype;
  purchase public.npc_residence_purchases%rowtype;
begin
  if p_npc_id is null or length(btrim(p_npc_id)) = 0
    or p_property_id is null
    or p_idempotency_key is null
    or length(p_idempotency_key) not between 16 and 128
    or p_game_minute is null or p_game_minute < 0 then
    raise exception 'INVALID_NPC_RESIDENCE_PURCHASE_REQUEST';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(p_npc_id || ':' || p_idempotency_key, 0)
  );

  select * into prior
  from public.npc_residence_purchases
  where npc_id = p_npc_id and idempotency_key = p_idempotency_key;

  if found then
    if prior.property_id <> p_property_id then
      raise exception 'NPC_RESIDENCE_IDEMPOTENCY_CONFLICT';
    end if;
    return jsonb_build_object(
      'ok', true, 'replayed', true,
      'purchase_id', prior.id, 'residence_id', prior.residence_id,
      'property_id', prior.property_id
    );
  end if;

  select * into account
  from public.npc_economy_accounts
  where npc_id = p_npc_id
  for update;

  if not found then raise exception 'NPC_ECONOMY_ACCOUNT_NOT_FOUND'; end if;
  if p_game_minute < account.last_game_minute then
    raise exception 'STALE_NPC_GAME_MINUTE';
  end if;

  select * into household_member
  from public.npc_household_members
  where npc_id = p_npc_id
  for update;

  if not found or household_member.member_role <> 'owner' then
    raise exception 'NPC_HOUSEHOLD_OWNER_REQUIRED';
  end if;

  -- Serialize household upgrades as well as per-NPC idempotent requests.
  perform pg_advisory_xact_lock(
    hashtextextended(household_member.household_id::text, 1)
  );

  select gp.id, gp.purchase_price, gp.house_type_id,
         m.compound_id, c.id as compound_row_id, md.district_id,
         ht.floors, ht.bedrooms
    into property_row
  from public.game_properties gp
  join public.game_property_residential_compounds m on m.property_id = gp.id
  join public.npc_residential_compounds c
    on c.compound_id = m.compound_id and c.is_active = true
  join public.map_location_districts md on md.location_id = gp.location_id
  join public.house_types ht on ht.id = gp.house_type_id and ht.is_active = true
  where gp.id = p_property_id
    and gp.is_active = true
    and gp.purchase_price > 0
    and gp.house_type_id is not null
  for update of gp, c;

  if not found then raise exception 'NPC_PROPERTY_OFFER_NOT_AVAILABLE'; end if;
  if property_row.district_id <> account.home_district_id then
    raise exception 'NPC_PROPERTY_OUTSIDE_HOME_DISTRICT';
  end if;

  if exists (
    select 1 from public.npc_residence_purchases
    where property_id = p_property_id
  ) then
    raise exception 'NPC_PROPERTY_ALREADY_PURCHASED';
  end if;

  select * into current_residence
  from public.npc_residences
  where household_id = household_member.household_id and status = 'active'
  for update;

  if found then
    if current_residence.property_id is not null then
      select gp.purchase_price, ht.floors, ht.bedrooms
        into current_house
      from public.game_properties gp
      join public.house_types ht on ht.id = gp.house_type_id
      where gp.id = current_residence.property_id;

      if found and (
        property_row.purchase_price <= current_house.purchase_price
        or (
          property_row.floors <= current_house.floors
          and property_row.bedrooms <= current_house.bedrooms
        )
      ) then
        raise exception 'NPC_HOME_MUST_BE_AN_UPGRADE';
      end if;
    end if;
    update public.npc_residences
    set status = 'vacant', updated_at = now()
    where id = current_residence.id;
  end if;

  if account.cash_minor < account.essential_reserve_minor
    or account.cash_minor + account.savings_minor - account.essential_reserve_minor
      < property_row.purchase_price then
    raise exception 'NPC_INSUFFICIENT_RESIDENCE_FUNDS';
  end if;

  cash_spend := least(
    property_row.purchase_price,
    greatest(0, account.cash_minor - account.essential_reserve_minor)
  );
  savings_spend := property_row.purchase_price - cash_spend;

  update public.npc_economy_accounts
  set cash_minor = cash_minor - cash_spend,
      savings_minor = savings_minor - savings_spend,
      total_expenses_minor = total_expenses_minor + property_row.purchase_price,
      last_game_minute = p_game_minute,
      updated_at = now()
  where npc_id = p_npc_id;

  insert into public.npc_residences(
    household_id, compound_id, property_id, house_type_id, status
  ) values (
    household_member.household_id,
    property_row.compound_row_id,
    property_row.id,
    property_row.house_type_id,
    'active'
  ) returning * into next_residence;

  insert into public.npc_residence_access(residence_id, npc_id, access_level)
  select next_residence.id, member.npc_id,
    case when member.member_role = 'owner' then 'owner' else 'resident' end
  from public.npc_household_members member
  where member.household_id = household_member.household_id;

  insert into public.npc_residence_purchases(
    npc_id, property_id, residence_id, idempotency_key,
    purchase_price_minor, game_minute
  ) values (
    p_npc_id, property_row.id, next_residence.id, p_idempotency_key,
    property_row.purchase_price, p_game_minute
  ) returning * into purchase;

  return jsonb_build_object(
    'ok', true, 'replayed', false,
    'purchase_id', purchase.id, 'residence_id', next_residence.id,
    'property_id', property_row.id,
    'house_type_id', property_row.house_type_id,
    'purchase_price_minor', property_row.purchase_price
  );
end;
$$;

-- Safe client read model. The view contains only active world-residence data.
create or replace view public.npc_residential_scene_data
with (security_invoker = true)
as
select
  r.id as residence_id,
  h.id as household_id,
  c.lot_id,
  c.compound_id,
  c.location_id,
  c.district_id,
  c.scene_slug,
  c.obstacle_id,
  r.house_type_id,
  r.property_id,
  coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', f.id,
      'item_id', f.item_id,
      'slot_id', f.slot_id,
      'fixture_kind', f.fixture_kind,
      'category', ci.category,
      'art_key', ci.art_key,
      'slot_type', ci.slot_type,
      'access_mode', f.access_mode,
      'facing_deg', f.facing_deg,
      'floor', f.floor,
      'x_percent', f.x_percent,
      'y_percent', f.y_percent,
      'approach_x_percent', f.approach_x_percent,
      'approach_y_percent', f.approach_y_percent,
      'rotation_deg', f.rotation_deg
    ) order by f.floor, f.slot_id)
    from public.npc_residence_fixtures f
    join public.content_items ci on ci.id = f.item_id
    where f.residence_id = r.id and f.is_active = true
  ), '[]'::jsonb) as fixtures,
  coalesce((
    select jsonb_agg(a.npc_id order by a.npc_id)
    from public.npc_residence_access a
    where a.residence_id = r.id
      and a.access_level in ('owner', 'resident')
  ), '[]'::jsonb) as authorized_npc_ids
from public.npc_residences r
join public.npc_households h on h.id = r.household_id
join public.npc_residential_compounds c on c.id = r.compound_id
where r.status = 'active' and c.is_active = true;

-- All tables are protected. Browser access is read-only through the scene view.
alter table public.npc_residential_compounds enable row level security;
alter table public.game_property_residential_compounds enable row level security;
alter table public.npc_households enable row level security;
alter table public.npc_household_members enable row level security;
alter table public.npc_residences enable row level security;
alter table public.npc_residence_access enable row level security;
alter table public.npc_residence_fixtures enable row level security;
alter table public.npc_residence_purchases enable row level security;
alter table public.npc_economy_accounts enable row level security;

create policy npc_residential_compounds_read_active
  on public.npc_residential_compounds for select to authenticated
  using (is_active);

create policy game_property_residential_compounds_read_active
  on public.game_property_residential_compounds for select to authenticated
  using (exists (
    select 1 from public.game_properties gp
    where gp.id = property_id and gp.is_active = true
  ));

create policy npc_households_read_active
  on public.npc_households for select to authenticated
  using (exists (
    select 1 from public.npc_residences r
    where r.household_id = id and r.status = 'active'
  ));

create policy npc_residences_read_active
  on public.npc_residences for select to authenticated
  using (status = 'active');

create policy npc_residence_access_read_active
  on public.npc_residence_access for select to authenticated
  using (access_level in ('owner', 'resident') and exists (
    select 1 from public.npc_residences r
    where r.id = residence_id and r.status = 'active'
  ));

create policy npc_residence_fixtures_read_active
  on public.npc_residence_fixtures for select to authenticated
  using (is_active and exists (
    select 1 from public.npc_residences r
    where r.id = residence_id and r.status = 'active'
  ));

-- No authenticated write policies. Trusted server code uses service_role.
revoke all on public.npc_residential_compounds,
  public.game_property_residential_compounds,
  public.npc_households,
  public.npc_household_members,
  public.npc_residences,
  public.npc_residence_access,
  public.npc_residence_fixtures,
  public.npc_residence_purchases,
  public.npc_economy_accounts
from anon, authenticated;

grant select on public.npc_residential_compounds,
  public.game_property_residential_compounds,
  public.npc_households,
  public.npc_residences,
  public.npc_residence_access,
  public.npc_residence_fixtures
to authenticated;

revoke all on public.npc_residential_scene_data from anon, authenticated, service_role;
grant select on public.npc_residential_scene_data to authenticated, service_role;
-- The invoker-security scene view joins the existing public catalogues.
grant select on public.house_types, public.content_items to authenticated;

grant all on public.npc_residential_compounds,
  public.game_property_residential_compounds,
  public.npc_households,
  public.npc_household_members,
  public.npc_residences,
  public.npc_residence_access,
  public.npc_residence_fixtures,
  public.npc_residence_purchases,
  public.npc_economy_accounts
to service_role;

revoke all on function public.npc_purchase_residence(text, uuid, text, bigint)
from public, anon, authenticated;
grant execute on function public.npc_purchase_residence(text, uuid, text, bigint)
to service_role;

revoke all on function public.validate_npc_residential_compound() from public, anon, authenticated;
revoke all on function public.validate_game_property_residential_compound() from public, anon, authenticated;
revoke all on function public.validate_npc_residence() from public, anon, authenticated;
revoke all on function public.validate_npc_residence_fixture() from public, anon, authenticated;
revoke all on function public.validate_npc_residence_access() from public, anon, authenticated;
```

## Scene-source audit (2026-12-20)

The current scene code was inspected before authoring any database compound rows. The runtime registry in `src/game/npc-population-residences.ts` deliberately accepts only obstacles where all of the following hold:

- `kind = 'compound'`;
- `residential = true`;
- the obstacle has a non-empty stable ID and finite positive dimensions;
- its scene has a canonical `districtId` and non-empty `slug`.

The source audit found these distinct cases:

| Scene source | Current obstacle IDs / behaviour | Registry status |
|---|---|---|
| `addHouseBlocks` in `src/game/district-streets.ts` | Emits `district-house-0` through `district-house-5`, each explicitly marked `residential: true`. It emits up to six, depending on available clear space. | Eligible only in areas where `addHouseBlocks` is actually applied and where road frontage/path validation succeeds. |
| `townNeighborhoodArea` in `src/game/town-neighborhood.ts` | Emits `town-plot-x-z` obstacles from `town.grid.plotCells` as `kind: 'compound'`, but does not mark them residential. | Not eligible. A plot cell is not sufficient evidence that a completed residential compound exists. |
| `generatedNeighborhoodArea` in `src/game/neighborhood-model.ts` | Emits `district-community-compound` as a generic compound without `residential: true`. | Not eligible. |
| `OKE_FIA_AREA` in `src/game/neighborhood-model.ts` | Contains 15 named compound obstacles. The Blender layout `scripts/blender/layouts/oke-fia.json` contains the same 15 lots, and `scripts/blender/neighborhood_environments.py` assigns a house model to every lot. All 15 collision obstacles are now explicitly marked `residential: true`. | Eligible in the runtime registry; tests assert all 15 have frontage and a roadside approach. Their exterior Blender configuration currently renders every lot as a duplex, which must be reconciled with the mixed NPC house-type catalogue before property listings are mapped. |
| `OJA_OBA_AREA` and `CITY_CENTRE_AREA` | Hand-built market/Olaiya obstacle layouts; no explicit residential compound classification was found in the inspected obstacle definitions. | No verified residential compounds identified from these definitions. |

Important implications:

1. Do not convert every `town-plot-x-z` plot into a residence automatically. The current data does not distinguish built homes from vacant or other plots.
2. Oke-Fia's 15 footprints were checked against the exported Blender layout and the scene builder: every lot has a corresponding rendered house. They are now explicitly classified as residential. However, the current Blender decor assigns duplex exteriors to all 15 lots; do not map mixed house-type listings to them until the NPC exterior presentation is made consistent with the generic/mixed housing requirement.
3. `addHouseBlocks` is conditional: `neighborhood-model.ts` applies it only when `DISTRICT_FEATURES[slug]` exists. Its six-house maximum is not proof that every one of the ten districts has six eligible compounds.
4. The property catalogue has 50 active listings, but the code audit does not establish 50 distinct, verified, purchasable residential lots. No property-to-compound rows should be seeded from the current obstacle IDs yet.
5. The runtime compound ID remains `districtId:sceneSlug:obstacleId`. The `location_id` for a listing must resolve to the exact scene slug used by the neighbourhood entry point; matching a district label alone is insufficient.

**Authoring blocker:** Oke-Fia now contributes 15 verified residential compound IDs, and feature-generated areas may contribute up to six explicitly classified houses where `addHouseBlocks` is applied. This is not yet a complete inventory for the ten districts, and it does not establish the required 50 compatible property lots. The remaining scenes need the same source-to-collision audit, followed by an exterior/type compatibility pass and exact location-to-scene resolution. Do not seed property-to-compound rows yet.

## Canonical district-scene identity and property inventory (2026-12-21)

The ten district roots now declare their canonical neighbourhood scene slug in `src/data/osogbo-town.json` via `districts[].neighborhoodSlug`. This is the stable bridge between the district model and the location rows used by gameplay:

| District ID | District location / scene slug | Residential scene source |
|---|---|---|
| `olaiya` | `city-centre` | Five scene-authored NPC compound footprints in the procedural Olaiya street scene. |
| `oja-oba` | `oja-oba` | Existing market scene; residential house blocks are now generated from its road-clearance layout. |
| `isale-aro` | `isale-aro` | Generated district area; generated house blocks are now associated with canonical district identity. |
| `ogo-oluwa` | `ogo-oluwa` | Generated district area; generated house blocks are now associated with canonical district identity. |
| `oke-fia` | `oke-fia` | Bespoke Hillview/Oke-Fia scene with 15 explicitly authored residential compounds. |
| `old-garage` | `old-garage` | Existing generated district area; generated house blocks are now associated with canonical district identity. |
| `abere-ring-road` | `abere-ring-road` | Generated district area; generated house blocks are now associated with canonical district identity. |
| `ota-efun-testing-ground` | `ota-efun-testing-ground` | Generated district area; generated house blocks are now associated with canonical district identity. |
| `riverside` | `riverside` | Generated district area; generated house blocks are now associated with canonical district identity. |
| `oke-baale` | `oke-baale` | Existing town-landmark scene; the district-root scene now receives generated house blocks. |

The runtime scene resolver now carries district identity into generated areas using this authored mapping. District-root town scenes receive residential house blocks even when they have no additional feature blocks. Oja-Oba's existing hand-built area is passed through the same road-clearance house-block generator. No map landmarks were added or renamed.

### Live property/location facts

A read-only query against the current Supabase project verified:

- `locations` and `map_location_districts` contain 46 mapped locations.
- There are 50 active residential property listings: five per canonical district.
- Each district has one active listing for each of the five house types: bungalow, duplex, mini-flat, single-room, and studio-flat.
- None of the 50 active listings has `metadata.residential_compound`.
- The five Olaiya listings use the `city-centre` location; the other district listings use their district-root location slug.

The source and test changes cover canonical district identity and scene-authored residential footprints in Olaiya. Olaiya uses its own 1600 x 1200 coordinate space; the generic 640 x 560 house-block generator must not be applied to it with incorrect scale. Do not map listings until the rendered compounds and their access points have been visually verified.

**Backfill status:** no property-to-compound mapping rows are ready to seed yet. The other nine district scenes still need their exact generated compound counts checked against the five-listing requirement. Olaiya's five code-authored footprints now exist, but their procedural 3D appearance and access geometry must be verified before mapping. Once those checks pass, mapping can use the exact `location_id`, `district_id`, `scene_slug`, and obstacle IDs without inferring from labels.

## Required data authoring and backfill

Do **not** generate mapping rows from property names, district labels, `mapPlot`, or guessed obstacle IDs.

1. Export the real residential `NeighborhoodArea` scene definitions and identify each obstacle where `kind = 'compound'` and `residential = true`.
2. For each authored compound, verify its `location_id`, canonical `district_id`, `scene_slug`, and `obstacle_id` against the running scene.
3. Insert those verified rows into `npc_residential_compounds`. The generated `compound_id` is computed by PostgreSQL.
4. Map each active residential `game_properties` listing to exactly one compatible compound in `game_property_residential_compounds`. If there are not enough compatible compounds, add/author more compounds in the scene first; do not reuse a lot for multiple listings.
5. Create households and household members for the generated NPC identities. Keep the NPC IDs aligned with the canonical population identity source.
6. Create one active `npc_residences` row per occupied compound. Add actual furniture placements only after the interior layout is authored. A slot in `house_types.slots` is a possible location, not proof that furniture exists.
7. Create `npc_residence_access` rows for each authorized resident. The rest planner may use only active bed/seat fixture rows whose access list includes that NPC.
8. Validate counts and orphan records before enabling purchases:
   - every active house listing has one verified property/compound mapping;
   - every active residence has a matching property, house type, compound, and household;
   - every active rest station references a real placed furniture item and a valid catalogue slot;
   - every authorized NPC is a member of the residence household;
   - no compound has more than one active residence.

## Application connection contract

- The existing client already resolves districts using `map_location_districts`; this is now the canonical source for NPC property offers.
- After this schema is applied, query `npc_residential_scene_data` as a read-only scene catalogue. Use `parseNpcResidentialSceneRecords` in `src/game/npc-population-residential-data.ts` to validate the view rows and produce catalogue-backed `HousePlacement[]`. The parser rejects invalid compound tuples, unknown house types, mismatched furniture slots, duplicate fixtures, invalid floors, and residences without an authorized private bed and seat.
- Convert stored percentages using the existing `roomPercentToPosition` / room contract helpers. Do not introduce a second set of room dimensions or slot definitions.
- The current NPC visit/portal contract is ground-floor-only. The parser therefore requires a ground-floor private bed and seat and only registers ground-floor rest stations; upstairs furniture remains part of the rendered placement data but is not routable until NPC floor transitions are implemented.
- The NPC scene adapter must confirm real gate, courtyard, and interior-threshold movement before dispatching the existing residential visit commands. Never teleport an NPC to satisfy a portal.
- Seed `npc_economy_accounts` from the authoritative NPC economy initialization service before enabling durable purchases. The included `npc_purchase_residence` transaction locks the NPC account, validates district and property/compound mapping, enforces the reserve and upgrade rules, writes the residence and access rows, and records an idempotent purchase ledger entry. Invoke it only from trusted server code using service_role. The current client-side NPC budget is simulation state, not a durable wallet. Do not write NPC purchases to `player_properties`, `player_houses`, `home_items`, `house_placements`, or player wallets.
- Do not expose service-role credentials to the browser. Keep the scene view read-only and keep all purchase/ownership mutations on the trusted server.

## Verification queries after the migration and authoring pass

```sql
select count(*) as active_unmapped_housing_listings
from public.game_properties gp
left join public.game_property_residential_compounds m on m.property_id = gp.id
where gp.is_active = true
  and gp.house_type_id is not null
  and gp.purchase_price is not null
  and m.property_id is null;

select c.compound_id, count(r.id) as active_residences
from public.npc_residential_compounds c
left join public.npc_residences r
  on r.compound_id = c.id and r.status = 'active'
group by c.compound_id
having count(r.id) > 1;

select r.id as residence_id, f.id as fixture_id, f.fixture_kind, f.item_id, f.slot_id
from public.npc_residences r
join public.npc_residence_fixtures f on f.residence_id = r.id
left join public.content_items ci on ci.id = f.item_id and ci.is_active = true
where r.status = 'active'
  and (ci.id is null or (f.fixture_kind = 'bed' and ci.slot_type <> 'bed')
    or (f.fixture_kind = 'seat' and ci.slot_type <> 'seat'));

select a.residence_id, a.npc_id
from public.npc_residence_access a
left join public.npc_household_members hm
  on hm.household_id = (select r.household_id from public.npc_residences r where r.id = a.residence_id)
 and hm.npc_id = a.npc_id
where hm.npc_id is null;
```

## Rollout order

1. Author and review compound assignments from the actual ten district scene files.
2. Apply the reviewed migration to a Supabase development branch first.
3. Populate mapping, household, residence, fixture, and access rows from verified source data.
4. Run the verification queries and Supabase security/performance issues checks.
5. Add the typed client reader and trusted server purchase adapter against the new view/tables.
6. Run NPC residential, scene movement, purchase idempotency, and RLS integration tests.
7. Only then enable NPC house purchasing in the live simulation.

## Olaiya residential footprint authoring — 2026-12-21

- Added five 7 m × 7 m NPC compound footprints to the canonical `city-centre` collision layout. The plots meet the existing 5.6 m × 5.7 m NPC minimum plot contract.
- The five lots are positioned clear of the existing Olaiya roads, named street places, and authored trees; their gates face existing horizontal roads. No roads, shops, kiosks, or landmarks were moved or added.
- The Blender city-centre configuration now assigns existing house archetypes to those five lots. The layout exporter carries an optional per-compound frontage side while preserving the existing first-arterial default for all older plots.
- The committed `scripts/blender/layouts/city-centre.json` is updated to match the authored TypeScript footprints.
- **Visual gate:** Olaiya no longer depends on `olaiya.glb`; its roads, buildings, compound walls/houses, paths, street furniture, and decorative props are rendered by the R3F scene from TypeScript data. Visually inspect the in-game procedural scene and verify the five house frontages/access points before enabling NPC residence or property mapping rows.
- No Supabase schema, property mapping, household, or residence rows were changed.


## Olaiya procedural scene conversion — 2026-12-21

- Removed `public/models/environments/neighborhoods/olaiya.glb` and its Blender-only `city-centre.json` export.
- Removed the Olaiya GLB environment reference from `CITY_CENTRE_AREA`. The existing R3F neighbourhood renderer now renders its canonical roads, sidewalks, road markings, crossings, shops, landmarks, trees, residential compounds, and street furniture directly from code.
- Added code-authored pedestrian approaches from the existing road access points to each named Olaiya street place, plus market/adire dressing props using the existing procedural prop system.
- The Blender layout exporter and generator now remain responsible for Hillview only; Olaiya is no longer regenerated as a separate GLB.
- This is the first procedural conversion pass, not final visual sign-off. The in-game scene still needs visual review for scale, clipping, street flow, compound facade direction, and mobile performance before property mappings or NPC home activation.
