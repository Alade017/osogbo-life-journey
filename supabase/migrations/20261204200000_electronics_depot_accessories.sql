-- Phones are a built-in feature for every player and NPC, so the electronics depot stops selling them.
-- It sells accessories and household appliances instead.

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack,
  usable, equippable, buy_price, sell_price, sellable)
select v.slug, v.name, v.description, 'electronics', 'package', 0, true, v.max_stack, false, false,
  v.price, round(v.price / 2.0)::bigint, true
from (values
  ('wireless_earphones', 'Wireless Earphones', 'Bluetooth earphones with a charging case.', 10, 12000),
  ('wired_earphones', 'Wired Earphones', 'Simple earphones with a 3.5mm jack.', 20, 3500),
  ('phone_charger', 'Fast Phone Charger', 'A fast-charging adaptor and cable.', 20, 4500),
  ('power_bank', 'Power Bank', 'A 10,000mAh power bank for long days out.', 10, 15000),
  ('phone_case', 'Phone Case', 'A protective case for most phone models.', 20, 2000),
  ('screen_protector', 'Screen Protector', 'Tempered glass screen protector.', 20, 1200),
  ('bluetooth_speaker', 'Bluetooth Speaker', 'A portable speaker for music at home or on the go.', 10, 18000),
  ('electric_kettle', 'Electric Kettle', 'A 1.7 litre electric kettle for tea and pap water.', 5, 14000),
  ('table_fan', 'Table Fan', 'A 16-inch table fan for hot afternoons.', 5, 22000),
  ('electric_iron', 'Electric Iron', 'A steam iron for the family wrapper and shirts.', 5, 9000),
  ('extension_board', 'Extension Board', 'A multi-socket extension board with surge protection.', 10, 5000)
) as v(slug, name, description, max_stack, price)
where not exists (select 1 from public.inventory_items i where i.slug = v.slug);

delete from public.stall_supplier_goods g
 using public.stall_suppliers s, public.inventory_items i
 where s.id = g.supplier_id and i.id = g.item_id
   and s.slug = 'oja-oba-electronics-depot' and i.slug = 'phone';

insert into public.stall_supplier_goods (supplier_id, item_id, retail_price, bulk_price, stock, restock_target, updated_at)
select sup.id, it.id, it.buy_price, round(it.buy_price * 0.85)::bigint, g.target, g.target, now()
from (values
  ('wireless_earphones', 100), ('wired_earphones', 200), ('phone_charger', 200), ('power_bank', 80),
  ('phone_case', 200), ('screen_protector', 200), ('bluetooth_speaker', 40), ('electric_kettle', 20),
  ('table_fan', 15), ('electric_iron', 20), ('extension_board', 60)
) as g(item_slug, target)
join public.stall_suppliers sup on sup.slug = 'oja-oba-electronics-depot'
join public.inventory_items it on it.slug = g.item_slug
where not exists (
  select 1 from public.stall_supplier_goods sg where sg.supplier_id = sup.id and sg.item_id = it.id
);
