-- Black Tee: a standard tee in a new colour. Uses the existing tee renderer, so no new geometry.
insert into public.inventory_items(slug,name,description,category,icon,value,buy_price,sell_price,stackable,max_stack,usable,sellable,equippable,equipment_slot,effects) values
('black_tee','Black Tee','A basic black tee for everyday wear.','clothing','shirt',1200,1200,600,false,1,false,true,true,'top','{"wearable":{"slot":"top","color":"#1c1c1e","cut":"tee"}}')
on conflict(slug) do nothing;
insert into public.shop_items(shop_id,item_id,buy_price,sell_price,stock,is_available)
select s.id,i.id,i.buy_price,i.sell_price,null,true from public.shops s cross join public.inventory_items i
where s.category='clothing' and i.slug='black_tee'
on conflict(shop_id,item_id) do nothing;
insert into public.content_items(id,category,slot_type,art_key,price_minor,verify,stackable)
select slug,'outfit',equipment_slot,slug,buy_price,true,false from public.inventory_items
where slug='black_tee' on conflict(id) do nothing;
notify pgrst,'reload schema';
