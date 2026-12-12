-- Add the 44-ingredient catalogue rows that are not yet in inventory_items.
-- Ingredients are category 'food' with usable = false, so they are stored, never eaten directly.
-- Prices are the base prices from src/lib/food-ingredients.ts; shops set their own listing prices.
begin;

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'ofada-rice', 'Ofada rice', 'Raw ingredient, sold by 1 kg', 'food', 'package', 2200, true, 99, false, 2200, 0, false
where not exists (select 1 from public.inventory_items where slug = 'ofada-rice');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'cowpea', 'Black-eyed beans', 'Raw ingredient, sold by 1 kg', 'food', 'package', 1500, true, 99, false, 1500, 0, false
where not exists (select 1 from public.inventory_items where slug = 'cowpea');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'yam-flour', 'Yam flour', 'Raw ingredient, sold by 1 kg', 'food', 'package', 1500, true, 99, false, 1500, 0, false
where not exists (select 1 from public.inventory_items where slug = 'yam-flour');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'maize', 'Maize', 'Raw ingredient, sold by 1 kg', 'food', 'package', 900, true, 99, false, 900, 0, false
where not exists (select 1 from public.inventory_items where slug = 'maize');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'wheat-flour', 'Wheat flour', 'Raw ingredient, sold by 1 kg', 'food', 'package', 1000, true, 99, false, 1000, 0, false
where not exists (select 1 from public.inventory_items where slug = 'wheat-flour');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'cocoyam', 'Cocoyam', 'Raw ingredient, sold by 1 tuber', 'food', 'package', 1200, true, 99, false, 1200, 0, false
where not exists (select 1 from public.inventory_items where slug = 'cocoyam');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'plantain', 'Ripe plantain', 'Raw ingredient, sold by 1 bunch', 'food', 'package', 1500, true, 99, false, 1500, 0, false
where not exists (select 1 from public.inventory_items where slug = 'plantain');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'bread', 'Bread', 'Raw ingredient, sold by 1 loaf', 'food', 'package', 800, true, 99, false, 800, 0, false
where not exists (select 1 from public.inventory_items where slug = 'bread');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'tomatoes', 'Tomatoes', 'Raw ingredient, sold by 1 basket', 'food', 'package', 1200, true, 99, false, 1200, 0, false
where not exists (select 1 from public.inventory_items where slug = 'tomatoes');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'onions', 'Onions', 'Raw ingredient, sold by 1 kg', 'food', 'package', 1000, true, 99, false, 1000, 0, false
where not exists (select 1 from public.inventory_items where slug = 'onions');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'scotch-pepper', 'Scotch bonnet pepper', 'Raw ingredient, sold by 1 bundle', 'food', 'package', 500, true, 99, false, 500, 0, false
where not exists (select 1 from public.inventory_items where slug = 'scotch-pepper');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'green-pepper', 'Green pepper', 'Raw ingredient, sold by 1 bundle', 'food', 'package', 600, true, 99, false, 600, 0, false
where not exists (select 1 from public.inventory_items where slug = 'green-pepper');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'ginger', 'Ginger', 'Raw ingredient, sold by 100 g', 'food', 'package', 400, true, 99, false, 400, 0, false
where not exists (select 1 from public.inventory_items where slug = 'ginger');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'curry-powder', 'Curry powder', 'Raw ingredient, sold by 100 g', 'food', 'package', 700, true, 99, false, 700, 0, false
where not exists (select 1 from public.inventory_items where slug = 'curry-powder');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'bay-leaf', 'Bay leaves', 'Raw ingredient, sold by 10 leaves', 'food', 'package', 300, true, 99, false, 300, 0, false
where not exists (select 1 from public.inventory_items where slug = 'bay-leaf');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'thyme', 'Thyme', 'Raw ingredient, sold by 50 g', 'food', 'package', 500, true, 99, false, 500, 0, false
where not exists (select 1 from public.inventory_items where slug = 'thyme');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'nutmeg', 'Nutmeg', 'Raw ingredient, sold by 50 g', 'food', 'package', 800, true, 99, false, 800, 0, false
where not exists (select 1 from public.inventory_items where slug = 'nutmeg');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'groundnut', 'Groundnut', 'Raw ingredient, sold by 500 g', 'food', 'package', 1200, true, 99, false, 1200, 0, false
where not exists (select 1 from public.inventory_items where slug = 'groundnut');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'seasoning-cubes', 'Seasoning cubes', 'Raw ingredient, sold by 10 packs', 'food', 'package', 800, true, 99, false, 800, 0, false
where not exists (select 1 from public.inventory_items where slug = 'seasoning-cubes');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'salt', 'Salt', 'Raw ingredient, sold by 1 kg', 'food', 'package', 400, true, 99, false, 400, 0, false
where not exists (select 1 from public.inventory_items where slug = 'salt');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'sugar', 'Sugar', 'Raw ingredient, sold by 1 kg', 'food', 'package', 1000, true, 99, false, 1000, 0, false
where not exists (select 1 from public.inventory_items where slug = 'sugar');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'tea-leaves', 'Tea leaves', 'Raw ingredient, sold by 100 g', 'food', 'package', 500, true, 99, false, 500, 0, false
where not exists (select 1 from public.inventory_items where slug = 'tea-leaves');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'milk', 'Powdered milk', 'Raw ingredient, sold by 400 g', 'food', 'package', 2000, true, 99, false, 2000, 0, false
where not exists (select 1 from public.inventory_items where slug = 'milk');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'vegetable-oil', 'Vegetable oil', 'Raw ingredient, sold by 1 litre', 'food', 'package', 2000, true, 99, false, 2000, 0, false
where not exists (select 1 from public.inventory_items where slug = 'vegetable-oil');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'egusi', 'Egusi (melon seeds)', 'Raw ingredient, sold by 500 g', 'food', 'package', 2500, true, 99, false, 2500, 0, false
where not exists (select 1 from public.inventory_items where slug = 'egusi');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'iru', 'Iru (locust beans)', 'Raw ingredient, sold by 100 g', 'food', 'package', 800, true, 99, false, 800, 0, false
where not exists (select 1 from public.inventory_items where slug = 'iru');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'ewedu', 'Ewedu leaves', 'Raw ingredient, sold by 1 bunch', 'food', 'package', 400, true, 99, false, 400, 0, false
where not exists (select 1 from public.inventory_items where slug = 'ewedu');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'efo', 'Spinach (efo)', 'Raw ingredient, sold by 1 bunch', 'food', 'package', 600, true, 99, false, 600, 0, false
where not exists (select 1 from public.inventory_items where slug = 'efo');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'bitter-leaf', 'Bitter leaf', 'Raw ingredient, sold by 1 bunch', 'food', 'package', 400, true, 99, false, 400, 0, false
where not exists (select 1 from public.inventory_items where slug = 'bitter-leaf');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'okra', 'Okra', 'Raw ingredient, sold by 1 bunch', 'food', 'package', 500, true, 99, false, 500, 0, false
where not exists (select 1 from public.inventory_items where slug = 'okra');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'eggs', 'Eggs', 'Raw ingredient, sold by 6 eggs', 'food', 'package', 1800, true, 99, false, 1800, 0, false
where not exists (select 1 from public.inventory_items where slug = 'eggs');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'goat-meat', 'Goat meat', 'Raw ingredient, sold by 1 kg', 'food', 'package', 6500, true, 99, false, 6500, 0, false
where not exists (select 1 from public.inventory_items where slug = 'goat-meat');

insert into public.inventory_items (slug, name, description, category, icon, value, stackable, max_stack, usable, buy_price, sell_price, sellable)
select 'ponmo', 'Ponmo (cow skin)', 'Raw ingredient, sold by 500 g', 'food', 'package', 2000, true, 99, false, 2000, 0, false
where not exists (select 1 from public.inventory_items where slug = 'ponmo');

commit;
