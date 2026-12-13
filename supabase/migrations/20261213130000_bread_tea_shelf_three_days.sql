-- Bread & tea keeps 3 days in the fridge (the low end of the 3-5 day range).
update public.food_ingredient_storage set shelf_days = 3 where item_slug = 'bread-tea';
