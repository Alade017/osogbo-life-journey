-- Bread & tea is no longer cooked. It is bought ready-made and kept in the fridge.
-- Bread is sold as Justrite Delite bread. Cooking ingredients are listed in two shops so they can be bought.
begin;

-- 1. Bread's display name.
update public.inventory_items set name = 'Justrite Delite bread' where slug = 'bread';

-- 2. Bread & tea: a ready food item at a fixed price, eaten from the fridge.
update public.inventory_items set buy_price = 1300 where slug = 'bread-tea';
delete from public.food_recipes where meal_slug = 'bread-tea';

-- 3. Fresh: bread & tea keeps one day, so purchases go to the fridge.
insert into public.food_ingredient_storage (item_slug, shelf_days) values ('bread-tea', 1)
on conflict (item_slug) do update set shelf_days = excluded.shelf_days;

-- 4. Shop listings at Osun Mall wholesale and Roundabout Provisions: bread & tea and every cooking ingredient.
insert into public.shop_items (shop_id, item_id, buy_price, stock, is_available)
select s.id, i.id, i.buy_price, null, true
from public.shops s
cross join public.inventory_items i
where s.id in ('e5be4a68-45a0-4d5d-af73-f02daec147e8', '5b6ce20f-6a3e-4b40-b67d-d89371d906e3')
  and i.buy_price is not null
  and (i.slug = 'bread-tea' or i.slug in (select item_slug from public.food_ingredient_storage))
  and not exists (select 1 from public.shop_items si where si.shop_id = s.id and si.item_id = i.id);

commit;
