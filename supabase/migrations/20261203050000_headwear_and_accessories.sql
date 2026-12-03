-- Headwear and carried accessories. Headwear uses the procedural head models.
-- Accessories go to their own slots: face (sunglasses), neck (necklace), wrist (watch), accessory (handbag).
-- All prices sit in the clothing band (7,000 - 20,000).
insert into public.inventory_items(slug,name,description,category,icon,value,buy_price,sell_price,stackable,max_stack,usable,sellable,equippable,equipment_slot,effects) values
('cap','Everyday Cap','A simple cap for sun and errands.','clothing','shirt',8000,8000,4000,false,1,false,true,true,'head','{}'),
('fila','Yoruba Fila','A structured traditional cap for formal days.','clothing','shirt',12000,12000,6000,false,1,false,true,true,'head','{}'),
('gele','Yoruba Gele','A tied head wrap for ceremonies and markets.','clothing','shirt',14000,14000,7000,false,1,false,true,true,'head','{}'),
('sunglasses','Sunglasses','Dark lenses for bright Osogbo afternoons.','clothing','shirt',9000,9000,4500,false,1,false,true,true,'face','{}'),
('beaded_necklace','Beaded Necklace','A strand of coloured glass beads.','clothing','shirt',11000,11000,5500,false,1,false,true,true,'neck','{}'),
('handbag','Leather Handbag','A carry bag with a short handle.','clothing','shirt',13000,13000,6500,false,1,false,true,true,'accessory','{}'),
('wristwatch','Wristwatch','A steel watch on a leather strap.','clothing','shirt',15000,15000,7500,false,1,false,true,true,'wrist','{}')
on conflict(slug) do nothing;
insert into public.shop_items(shop_id,item_id,buy_price,sell_price,stock,is_available)
select s.id,i.id,i.buy_price,i.sell_price,null,true from public.shops s cross join public.inventory_items i
where s.category='clothing' and i.slug in ('cap','fila','gele','sunglasses','beaded_necklace','handbag','wristwatch')
on conflict(shop_id,item_id) do nothing;
insert into public.content_items(id,category,slot_type,art_key,price_minor,verify,stackable)
select slug,'outfit',equipment_slot,slug,buy_price,true,false from public.inventory_items
where slug in ('cap','fila','gele','sunglasses','beaded_necklace','handbag','wristwatch') on conflict(id) do nothing;
do $$
begin
  if exists (
    select 1 from public.inventory_items
    where category = 'clothing' and (buy_price < 7000 or buy_price > 20000)
  ) then
    raise exception 'Clothing buy prices must stay between 7000 and 20000';
  end if;
end $$;
notify pgrst,'reload schema';
