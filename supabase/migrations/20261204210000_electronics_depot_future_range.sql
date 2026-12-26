-- Phones cannot be styled by players, so the depot drops the charger, power bank, phone case,
-- screen protector and extension board. It adds solar and household appliances the game will use.

delete from public.stall_supplier_goods g
 using public.stall_suppliers s, public.inventory_items i
 where s.id = g.supplier_id and i.id = g.item_id
   and s.slug = 'oja-oba-electronics-depot'
   and i.slug in ('phone_charger', 'power_bank', 'phone_case', 'screen_protector', 'extension_board');

delete from public.inventory_items
 where slug in ('phone_charger', 'power_bank', 'phone_case', 'screen_protector', 'extension_board');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack,
  usable, equippable, buy_price, sell_price, sellable)
select v.slug, v.name, v.description, 'electronics', 'package', 0, true, v.max_stack, false, false,
  v.price, round(v.price / 2.0)::bigint, true
from (values
  ('solar_panel', 'Solar Panel (100W)', 'A 100-watt solar panel for rooftops and off-grid power.', 10, 85000),
  ('solar_inverter', 'Solar Inverter (1kVA)', 'Turns battery power into household mains power.', 5, 120000),
  ('solar_battery', 'Solar Battery (100Ah)', 'A deep-cycle battery for storing solar power.', 5, 95000),
  ('petrol_generator', 'Small Petrol Generator', 'A portable generator for the nights the power goes off.', 2, 380000),
  ('television', 'Television (32-inch)', 'A flat-screen television for the living room.', 5, 130000),
  ('mini_fridge', 'Mini Fridge', 'A compact fridge for drinks and leftovers.', 4, 180000),
  ('split_ac', 'Split Air Conditioner (1HP)', 'A wall-mounted air conditioner for the bedroom.', 2, 320000),
  ('microwave', 'Microwave Oven', 'A kitchen microwave for quick meals.', 6, 65000),
  ('rice_cooker', 'Rice Cooker', 'An automatic rice cooker for busy households.', 10, 25000),
  ('blender', 'Blender', 'A kitchen blender for pepper, tomatoes and smoothies.', 10, 18000),
  ('standing_fan', 'Standing Fan', 'A floor fan for the sitting room.', 8, 30000),
  ('radio', 'Portable Radio', 'A battery radio for news, music and the market.', 20, 8000)
) as v(slug, name, description, max_stack, price)
where not exists (select 1 from public.inventory_items i where i.slug = v.slug);

insert into public.stall_supplier_goods (supplier_id, item_id, retail_price, bulk_price, stock, restock_target, updated_at)
select sup.id, it.id, it.buy_price, round(it.buy_price * 0.85)::bigint, g.target, g.target, now()
from (values
  ('solar_panel', 10), ('solar_inverter', 5), ('solar_battery', 5), ('petrol_generator', 2),
  ('television', 5), ('mini_fridge', 4), ('split_ac', 2), ('microwave', 6), ('rice_cooker', 10),
  ('blender', 10), ('standing_fan', 8), ('radio', 20)
) as g(item_slug, target)
join public.stall_suppliers sup on sup.slug = 'oja-oba-electronics-depot'
join public.inventory_items it on it.slug = g.item_slug
where not exists (
  select 1 from public.stall_supplier_goods sg where sg.supplier_id = sup.id and sg.item_id = it.id
);
