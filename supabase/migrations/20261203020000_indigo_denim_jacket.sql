-- Indigo Denim Jacket: an open-front jacket with long sleeves. Uses the wearable denim cut in the 3D renderer.
insert into public.inventory_items(slug,name,description,category,icon,value,buy_price,sell_price,stackable,max_stack,usable,sellable,equippable,equipment_slot,effects) values
('indigo_denim_jacket','Indigo Denim Jacket','An open-front indigo denim jacket with long sleeves.','clothing','shirt',2500,2500,1250,false,1,false,true,true,'top','{"wearable":{"slot":"top","color":"#3b5f86","cut":"denim"}}')
on conflict(slug) do nothing;
insert into public.shop_items(shop_id,item_id,buy_price,sell_price,stock,is_available)
select s.id,i.id,i.buy_price,i.sell_price,null,true from public.shops s cross join public.inventory_items i
where s.category='clothing' and i.slug='indigo_denim_jacket'
on conflict(shop_id,item_id) do nothing;
insert into public.content_items(id,category,slot_type,art_key,price_minor,verify,stackable)
select slug,'outfit',equipment_slot,slug,buy_price,true,false from public.inventory_items
where slug='indigo_denim_jacket' on conflict(id) do nothing;
notify pgrst,'reload schema';
