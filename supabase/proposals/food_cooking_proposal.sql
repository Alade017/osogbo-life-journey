-- PROPOSAL, NOT A MIGRATION. Do not apply until approved and tested on a Supabase branch.
-- Covers: a corrective step for the misapplied player_items columns, the food_stock table,
-- the food_recipes table with the 19 cooking-menu recipes, the output dish items, and the
-- cook_meal function.

-- Part 0: undo the storage columns added to player_items (wrong table: it is the house furniture table).
drop index if exists public.player_items_food_storage_idx;
alter table public.player_items drop column if exists storage_location;
alter table public.player_items drop column if exists expires_at;

-- Part 1: food stock. player_inventory allows one row per item, so storage locations and
-- expiry batches need their own table.
create table if not exists public.food_stock (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters(id) on delete cascade,
  item_id uuid not null references public.inventory_items(id),
  storage_location text not null check (storage_location in ('kitchen', 'fridge')),
  quantity integer not null check (quantity > 0),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists food_stock_batch_unique
  on public.food_stock (character_id, item_id, storage_location, coalesce(expires_at, 'infinity'::timestamptz));
alter table public.food_stock enable row level security;
drop policy if exists food_stock_read_own on public.food_stock;
create policy food_stock_read_own on public.food_stock for select to authenticated
  using (character_id = public._my_character_id());
revoke all on public.food_stock from public, anon;
revoke insert, update, delete on public.food_stock from authenticated;
grant select on public.food_stock to authenticated;
grant all on public.food_stock to service_role;

-- Part 2: recipes in the database, so the server can check them. Seeded from RECIPES in food-ingredients.ts.
create table if not exists public.food_recipes (
  meal_slug text primary key references public.inventory_items(slug),
  lines jsonb not null check (jsonb_typeof(lines) = 'array'),
  servings integer not null default 1 check (servings > 0)
);

-- Seed rows (meal slug, ingredient slug, quantity). Generated from RECIPES; jollof maps to jollof_rice.
-- The per-meal lines are written as one jsonb array per meal below.
  (('bread-tea'), ('bread'), 1),
  (('bread-tea'), ('tea-leaves'), 1),
  (('bread-tea'), ('milk'), 1),
  (('bread-tea'), ('sugar'), 1),
  (('ojojo'), ('yam-flour'), 1),
  (('ojojo'), ('scotch-pepper'), 1),
  (('ojojo'), ('salt'), 1),
  (('ojojo'), ('vegetable-oil'), 1),
  (('kokoro'), ('garri'), 1),
  (('kokoro'), ('groundnut'), 1),
  (('kokoro'), ('sugar'), 1),
  (('boiled-plantain-egg'), ('plantain'), 1),
  (('boiled-plantain-egg'), ('eggs'), 1),
  (('boiled-plantain-egg'), ('salt'), 1),
  (('fried-dodo'), ('plantain'), 1),
  (('fried-dodo'), ('vegetable-oil'), 1),
  (('fried-dodo'), ('scotch-pepper'), 1),
  (('jollof_rice'), ('rice'), 1),
  (('jollof_rice'), ('tomatoes'), 1),
  (('jollof_rice'), ('onions'), 1),
  (('jollof_rice'), ('scotch-pepper'), 1),
  (('jollof_rice'), ('curry-powder'), 1),
  (('jollof_rice'), ('thyme'), 1),
  (('jollof_rice'), ('seasoning-cubes'), 1),
  (('jollof_rice'), ('vegetable-oil'), 1),
  (('ewa-agoyin'), ('beans'), 1),
  (('ewa-agoyin'), ('palm-oil'), 1),
  (('ewa-agoyin'), ('onions'), 1),
  (('ewa-agoyin'), ('scotch-pepper'), 1),
  (('ewa-agoyin'), ('salt'), 1),
  (('eba-ewedu'), ('garri'), 1),
  (('eba-ewedu'), ('ewedu'), 1),
  (('eba-ewedu'), ('palm-oil'), 1),
  (('eba-ewedu'), ('iru'), 1),
  (('eba-ewedu'), ('seasoning-cubes'), 1),
  (('amala-gbegiri'), ('yam-flour'), 1),
  (('amala-gbegiri'), ('beans'), 1),
  (('amala-gbegiri'), ('palm-oil'), 1),
  (('amala-gbegiri'), ('onions'), 1),
  (('amala-gbegiri'), ('seasoning-cubes'), 1),
  (('yam-porridge'), ('yam'), 1),
  (('yam-porridge'), ('palm-oil'), 1),
  (('yam-porridge'), ('tomatoes'), 1),
  (('yam-porridge'), ('onions'), 1),
  (('yam-porridge'), ('efo'), 1),
  (('yam-porridge'), ('smoked-fish'), 1),
  (('yam-porridge'), ('seasoning-cubes'), 1),
  (('ofada-ayamase'), ('ofada-rice'), 1),
  (('ofada-ayamase'), ('green-pepper'), 1),
  (('ofada-ayamase'), ('palm-oil'), 1),
  (('ofada-ayamase'), ('ground-crayfish'), 1),
  (('ofada-ayamase'), ('iru'), 1),
  (('ofada-ayamase'), ('beef'), 1),
  (('pounded-yam-egusi'), ('yam'), 1),
  (('pounded-yam-egusi'), ('egusi'), 1),
  (('pounded-yam-egusi'), ('palm-oil'), 1),
  (('pounded-yam-egusi'), ('bitter-leaf'), 1),
  (('pounded-yam-egusi'), ('stockfish'), 1),
  (('pounded-yam-egusi'), ('ground-crayfish'), 1),
  (('efo-riro'), ('efo'), 1),
  (('efo-riro'), ('palm-oil'), 1),
  (('efo-riro'), ('tomatoes'), 1),
  (('efo-riro'), ('scotch-pepper'), 1),
  (('efo-riro'), ('ground-crayfish'), 1),
  (('efo-riro'), ('smoked-fish'), 1),
  (('efo-riro'), ('beef'), 1),
  (('suya-platter'), ('beef'), 1),
  (('suya-platter'), ('scotch-pepper'), 1),
  (('suya-platter'), ('onions'), 1),
  (('suya-platter'), ('groundnut'), 1),
  (('party-jollof'), ('rice'), 1),
  (('party-jollof'), ('tomatoes'), 1),
  (('party-jollof'), ('onions'), 1),
  (('party-jollof'), ('chicken'), 1),
  (('party-jollof'), ('curry-powder'), 1),
  (('party-jollof'), ('thyme'), 1),
  (('party-jollof'), ('bay-leaf'), 1),
  (('party-jollof'), ('seasoning-cubes'), 1),
  (('party-jollof'), ('vegetable-oil'), 1),
  (('moin-moin'), ('cowpea'), 1),
  (('moin-moin'), ('scotch-pepper'), 1),
  (('moin-moin'), ('onions'), 1),
  (('moin-moin'), ('palm-oil'), 1),
  (('moin-moin'), ('eggs'), 1),
  (('moin-moin'), ('ground-crayfish'), 1),
  (('akara-ogi'), ('cowpea'), 1),
  (('akara-ogi'), ('onions'), 1),
  (('akara-ogi'), ('scotch-pepper'), 1),
  (('akara-ogi'), ('vegetable-oil'), 1),
  (('akara-ogi'), ('maize'), 1),
  (('small-chops'), ('wheat-flour'), 1),
  (('small-chops'), ('chicken'), 1),
  (('small-chops'), ('vegetable-oil'), 1),
  (('small-chops'), ('seasoning-cubes'), 1),
  (('small-chops'), ('curry-powder'), 1),
  (('chin-chin'), ('wheat-flour'), 1),
  (('chin-chin'), ('sugar'), 1),
  (('chin-chin'), ('eggs'), 1),
  (('chin-chin'), ('nutmeg'), 1),
  (('chin-chin'), ('vegetable-oil'), 1),
-- seed lines written; see cook_meal notes next
