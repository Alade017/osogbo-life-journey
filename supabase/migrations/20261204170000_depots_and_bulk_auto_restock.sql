-- Depots for groceries, fresh fish and meat, and household goods, each with bulk stock to buy.
-- Each depot sells sellable items at retail (buy_price) and in bulk at 15% off.

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack,
  usable, equippable, buy_price, sell_price, sellable)
select v.slug, v.name, v.description, v.category, v.icon, 0, true, v.max_stack, false, false,
  v.price, round(v.price / 2.0)::bigint, true
from (values
  ('garri_bag', 'Garri (5kg bag)', 'Fine cassava flakes, the staple of every breakfast table.', 'food', 'package', 2400, 20),
  ('local_rice', 'Local Rice (5kg)', 'Parboiled local rice for the family pot.', 'food', 'package', 4500, 20),
  ('yam_tuber', 'Yam Tuber', 'A fat yam tuber, boiled, pounded or fried.', 'food', 'package', 1800, 20),
  ('palm_oil', 'Palm Oil (1 litre)', 'Red palm oil for stews and fried plantain.', 'food', 'package', 1600, 20),
  ('ground_crayfish', 'Ground Crayfish (small pack)', 'Dried and ground crayfish to season soups.', 'food', 'package', 2500, 20),
  ('honey_beans', 'Honey Beans (2kg)', 'Sweet honey beans for moin-moin and akara.', 'food', 'package', 3200, 20),
  ('fresh_catfish', 'Fresh Catfish', 'A whole fresh catfish from the live tanks.', 'food', 'package', 4000, 10),
  ('fresh_tilapia', 'Fresh Tilapia', 'Chilled tilapia, ready for the grill.', 'food', 'package', 2800, 10),
  ('smoked_fish', 'Smoked Fish', 'Smoked fish for pepper soup and stews.', 'food', 'package', 2200, 20),
  ('dried_stockfish', 'Dried Stockfish', 'Hard dried stockfish, soaked before cooking.', 'food', 'package', 6000, 10),
  ('beef_1kg', 'Beef (1kg)', 'Fresh butcher beef, cut to order.', 'food', 'package', 6500, 10),
  ('whole_chicken', 'Whole Chicken', 'A plump whole chicken from the poultry section.', 'food', 'package', 5000, 10),
  ('plastic_bucket', 'Plastic Bucket', 'A sturdy plastic bucket for water and washing.', 'miscellaneous', 'package', 1500, 10),
  ('plastic_basin', 'Plastic Basin', 'A wide plastic basin for the kitchen.', 'miscellaneous', 'package', 1200, 10),
  ('plastic_chair', 'Plastic Chair', 'A stackable plastic chair for the compound.', 'miscellaneous', 'package', 3000, 10),
  ('nails_1kg', 'Nails (1kg)', 'Mixed iron nails for small repairs.', 'miscellaneous', 'package', 1800, 20),
  ('candle_pack', 'Candle Pack', 'A pack of candles for the nights the power goes off.', 'miscellaneous', 'package', 500, 20),
  ('broom', 'Broom', 'A palm-frond broom for the shop floor.', 'miscellaneous', 'package', 800, 10)
) as v(slug, name, description, category, icon, price, max_stack)
where not exists (select 1 from public.inventory_items i where i.slug = v.slug);

insert into public.stall_suppliers (slug, name, location_id, stall_category, open_hour, close_hour, is_active)
select v.slug, v.name, l.id, v.stall_category, 8, 20, true
from (values
  ('eastside-produce-depot', 'Eastside Produce Depot', 'eastside-produce-coop', 'groceries'),
  ('fish-market-depot', 'Fish Market Depot', 'fish-market', 'fish'),
  ('town-market-hardware-depot', 'Osun Household & Hardware Depot', 'town-market', 'household')
) as v(slug, name, location_slug, stall_category)
join public.locations l on l.slug = v.location_slug
where not exists (select 1 from public.stall_suppliers s where s.slug = v.slug);

insert into public.stall_supplier_goods (supplier_id, item_id, retail_price, bulk_price, stock, updated_at)
select sup.id, it.id, it.buy_price, round(it.buy_price * 0.85)::bigint, 400, now()
from (values
  ('eastside-produce-depot', 'garri_bag'),
  ('eastside-produce-depot', 'local_rice'),
  ('eastside-produce-depot', 'yam_tuber'),
  ('eastside-produce-depot', 'palm_oil'),
  ('eastside-produce-depot', 'ground_crayfish'),
  ('eastside-produce-depot', 'honey_beans'),
  ('fish-market-depot', 'fresh_catfish'),
  ('fish-market-depot', 'fresh_tilapia'),
  ('fish-market-depot', 'smoked_fish'),
  ('fish-market-depot', 'dried_stockfish'),
  ('fish-market-depot', 'beef_1kg'),
  ('fish-market-depot', 'whole_chicken'),
  ('town-market-hardware-depot', 'plastic_bucket'),
  ('town-market-hardware-depot', 'plastic_basin'),
  ('town-market-hardware-depot', 'plastic_chair'),
  ('town-market-hardware-depot', 'nails_1kg'),
  ('town-market-hardware-depot', 'candle_pack'),
  ('town-market-hardware-depot', 'broom')
) as g(depot_slug, item_slug)
join public.stall_suppliers sup on sup.slug = g.depot_slug
join public.inventory_items it on it.slug = g.item_slug
where not exists (
  select 1 from public.stall_supplier_goods sg where sg.supplier_id = sup.id and sg.item_id = it.id
);

-- Auto-restock buys in bulk like a player does: each order is 30 to 500 units, and a service holds at most 1,000.
-- The settlement function is patched in place so the rest of its logic stays exactly as it is.
do $$
declare
  src text;
  old_block text := $old$      target := greatest(1, round((svc.elem->>'visitorsPerDay')::numeric))::integer;
      stock_units := coalesce((new_stock->>sid)::integer, 0);
      if stock_units < greatest(1, floor(target / 2)) then
        restock_units := target - stock_units;$old$;
  new_block text := $new$      target := least(1000, greatest(1, round((svc.elem->>'visitorsPerDay')::numeric)))::integer;
      stock_units := coalesce((new_stock->>sid)::integer, 0);
      if stock_units < greatest(1, floor(target / 2)) then
        restock_units := least(500, greatest(30, target - stock_units));
        if stock_units + restock_units > 1000 then restock_units := 1000 - stock_units; end if;$new$;
  old_guard text := $old$        if found and w.balance >= cost then$old$;
  new_guard text := $new$        if restock_units >= 30 and found and w.balance >= cost then$new$;
  old_stock text := $old$          new_stock := jsonb_set(new_stock, array[sid], to_jsonb(target));$old$;
  new_stock text := $new$          new_stock := jsonb_set(new_stock, array[sid], to_jsonb(stock_units + restock_units));$new$;
begin
  select pg_get_functiondef('public._settle_player_company_earnings(uuid)'::regprocedure) into src;
  if (length(src) - length(replace(src, old_block, ''))) / length(old_block) <> 1
     or (length(src) - length(replace(src, old_guard, ''))) / length(old_guard) <> 1
     or (length(src) - length(replace(src, old_stock, ''))) / length(old_stock) <> 1 then
    raise exception 'Auto-restock block not found exactly once; settlement function was not changed';
  end if;
  src := replace(src, old_block, new_block);
  src := replace(src, old_guard, new_guard);
  src := replace(src, old_stock, new_stock);
  execute src;
end $$;
