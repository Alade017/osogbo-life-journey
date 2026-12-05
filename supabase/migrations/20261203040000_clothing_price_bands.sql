-- Clothing prices move into the 7,000 - 20,000 band.
-- Bands follow quality (basic < standard < crafted < outerwear). Within a band, the items players
-- own most sit at the lower end, so the popular basics stay the most accessible.
-- Sell price stays at half the buy price, as before. Shop offers and content listings follow.
with prices(slug, buy) as (values
  ('basic_outfit',          7500),   -- starter basic top; the most owned clothing item
  ('sokoto',                7000),   -- basic trousers
  ('slippers',              7000),   -- basic footwear
  ('black_tee',             7000),   -- basic tee
  ('city_cream_tee',        7500),   -- basic tee
  ('cream_trainers',        9000),   -- standard footwear
  ('charcoal_trousers',     9000),   -- fitted trousers
  ('terracotta_long_sleeve',10000),  -- standard long sleeve
  ('ochre_polo',            11000),  -- polo with collar and placket
  ('adire_indigo_scarf',    12000),  -- hand-dyed cloth
  ('slate_hoodie',          13000),  -- hood and pouch
  ('indigo_adire_shirt',    14000),  -- patterned, crafted shirt
  ('indigo_denim_jacket',   15000),  -- outerwear
  ('adire_indigo_wrapper',  16000)   -- full crafted wrapper
)
update public.inventory_items i
  set buy_price = p.buy, sell_price = round(p.buy / 2.0)
  from prices p
  where i.slug = p.slug;

-- Keep every shop offer and content listing in step with the item price.
update public.shop_items si
  set buy_price = i.buy_price, sell_price = i.sell_price
  from public.inventory_items i
  where si.item_id = i.id and i.slug in (
    'basic_outfit','sokoto','slippers','black_tee','city_cream_tee','cream_trainers',
    'charcoal_trousers','terracotta_long_sleeve','ochre_polo','adire_indigo_scarf',
    'slate_hoodie','indigo_adire_shirt','indigo_denim_jacket','adire_indigo_wrapper');

update public.content_items c
  set price_minor = i.buy_price
  from public.inventory_items i
  where c.id = i.slug and i.slug in (
    'basic_outfit','sokoto','slippers','black_tee','city_cream_tee','cream_trainers',
    'charcoal_trousers','terracotta_long_sleeve','ochre_polo','adire_indigo_scarf',
    'slate_hoodie','indigo_adire_shirt','indigo_denim_jacket','adire_indigo_wrapper');

-- Fail the migration if any clothing price falls outside the band.
do $$
begin
  if exists (
    select 1 from public.inventory_items
    where category = 'clothing' and (buy_price < 7000 or buy_price > 20000)
  ) then
    raise exception 'Clothing buy prices must stay between 7000 and 20000';
  end if;
end $$;

notify pgrst, 'reload schema';
