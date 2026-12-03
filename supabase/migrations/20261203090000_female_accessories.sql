-- Female accessories: earrings (ear slot), necklaces (neck), a gem ring (hand), and hair accessories (hair).
-- Accessory prices sit in the accessory band (2,000 - 10,000), set by quality.
insert into public.inventory_items(slug,name,description,category,icon,value,buy_price,sell_price,stackable,max_stack,usable,sellable,equippable,equipment_slot,effects) values
('hoop_earrings','Gold Hoop Earrings','Hammered gold hoops for everyday wear.','clothing','shirt',6000,6000,3000,false,1,false,true,true,'ear','{}'),
('chandelier_earrings','Chandelier Earrings','Filigree drops with pearls and blue beads.','clothing','shirt',9000,9000,4500,false,1,false,true,true,'ear','{}'),
('layered_chain','Layered Gold Chain','Two fine gold chains that hang at different lengths.','clothing','shirt',7500,7500,3750,false,1,false,true,true,'neck','{}'),
('locket_necklace','Gold Locket','A round locket on a fine gold chain.','clothing','shirt',4500,4500,2250,false,1,false,true,true,'neck','{}'),
('gem_ring','Gem Ring','A gold band with a blue gem.','clothing','shirt',3500,3500,1750,false,1,false,true,true,'hand','{}'),
('padded_headband','Padded Headband','A cream padded headband with jewelled clusters.','clothing','shirt',5500,5500,2750,false,1,false,true,true,'hair','{}'),
('hair_clips','Pearl Hair Clips','A pair of gold clips with pearls.','clothing','shirt',2500,2500,1250,false,1,false,true,true,'hair','{}'),
('scrunchie','Silk Scrunchie','A soft navy scrunchie for the hair.','clothing','shirt',2000,2000,1000,false,1,false,true,true,'hair','{}')
on conflict(slug) do nothing;

insert into public.shop_items(shop_id,item_id,buy_price,sell_price,stock,is_available)
select s.id,i.id,i.buy_price,i.sell_price,null,true from public.shops s cross join public.inventory_items i
where s.category='clothing' and i.slug in ('hoop_earrings','chandelier_earrings','layered_chain','locket_necklace','gem_ring','padded_headband','hair_clips','scrunchie')
on conflict(shop_id,item_id) do nothing;

insert into public.content_items(id,category,slot_type,art_key,price_minor,verify,stackable)
select slug,'outfit',equipment_slot,slug,buy_price,true,false from public.inventory_items
where slug in ('hoop_earrings','chandelier_earrings','layered_chain','locket_necklace','gem_ring','padded_headband','hair_clips','scrunchie') on conflict(id) do nothing;

do $$
begin
  if exists (select 1 from public.inventory_items where equipment_slot in ('ear','neck','hand','hair','face','wrist','accessory') and (buy_price < 2000 or buy_price > 10000)) then
    raise exception 'Accessory buy prices must stay between 2000 and 10000';
  end if;
end $$;

notify pgrst,'reload schema';
