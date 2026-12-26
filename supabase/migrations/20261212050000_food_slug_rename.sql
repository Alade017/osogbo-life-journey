-- Rename the live raw-food slugs to the ingredient IDs used by the recipe catalogue.
-- Finished dishes (jollof_rice, meat_pie) keep their slugs.
-- fresh_catfish is not renamed or removed: it is referenced by stall_supplier_goods,
-- so removing it needs its supplier listing handled first (pending decision).
begin;

update public.player_items p
set item_id = m.new_slug
from (values
  ('garri_bag', 'garri'),
  ('local_rice', 'rice'),
  ('yam_tuber', 'yam'),
  ('palm_oil', 'palm-oil'),
  ('smoked_fish', 'smoked-fish'),
  ('dried_stockfish', 'stockfish'),
  ('fresh_tilapia', 'fish'),
  ('whole_chicken', 'chicken'),
  ('beef_1kg', 'beef'),
  ('honey_beans', 'beans'),
  ('ground_crayfish', 'ground-crayfish')
) as m(old_slug, new_slug)
where p.item_id = m.old_slug;

update public.inventory_items i
set slug = m.new_slug
from (values
  ('garri_bag', 'garri'),
  ('local_rice', 'rice'),
  ('yam_tuber', 'yam'),
  ('palm_oil', 'palm-oil'),
  ('smoked_fish', 'smoked-fish'),
  ('dried_stockfish', 'stockfish'),
  ('fresh_tilapia', 'fish'),
  ('whole_chicken', 'chicken'),
  ('beef_1kg', 'beef'),
  ('honey_beans', 'beans'),
  ('ground_crayfish', 'ground-crayfish')
) as m(old_slug, new_slug)
where i.slug = m.old_slug;

commit;
