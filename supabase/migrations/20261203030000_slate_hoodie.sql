-- Slate Hoodie: a long-sleeved hoodie with a hood, face opening and front pouch. Uses the wearable hoodie cut.
insert into public.inventory_items(slug,name,description,category,icon,value,buy_price,sell_price,stackable,max_stack,usable,sellable,equippable,equipment_slot,effects) values
('slate_hoodie','Slate Hoodie','A warm slate hoodie with a hood and a front pouch.','clothing','shirt',2000,2000,1000,false,1,false,true,true,'top','{"wearable":{"slot":"top","color":"#5b6470","cut":"hoodie"}}')
on conflict(slug) do nothing;
insert into public.shop_items(shop_id,item_id,buy_price,sell_price,stock,is_available)
select s.id,i.id,i.buy_price,i.sell_price,null,true from public.shops s cross join public.inventory_items i
where s.category='clothing' and i.slug='slate_hoodie'
on conflict(shop_id,item_id) do nothing;
insert into public.content_items(id,category,slot_type,art_key,price_minor,verify,stackable)
select slug,'outfit',equipment_slot,slug,buy_price,true,false from public.inventory_items
where slug='slate_hoodie' on conflict(id) do nothing;
notify pgrst,'reload schema';
