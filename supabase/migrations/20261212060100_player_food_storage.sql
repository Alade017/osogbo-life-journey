-- Storage location and expiry for food held by players.
-- storage_location is null for non-food items. Raw ingredients use 'kitchen' or 'fridge';
-- cooked meals default to 'fridge' when placed there. expires_at is null when an item never spoils.
begin;

alter table public.player_items
  add column if not exists storage_location text
    check (storage_location in ('fridge', 'kitchen', 'none')),
  add column if not exists expires_at timestamptz;

create index if not exists player_items_food_storage_idx
  on public.player_items (player_id, storage_location)
  where storage_location is not null;

commit;
