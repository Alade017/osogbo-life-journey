-- Cap designs inspired by the cap range: flat cap, trucker cap, newsboy cap and ivy cap.
-- All are head items, so they sit in the clothing band (7,000 - 20,000).
insert into public.inventory_items(slug,name,description,category,icon,value,buy_price,sell_price,stackable,max_stack,usable,sellable,equippable,equipment_slot,effects) values
('flat_cap','Flat Cap','A low eight-panel cap with a short peak and a centre button.','clothing','shirt',9500,9500,4750,false,1,false,true,true,'head','{}'),
('trucker_cap','Trucker Cap','A structured cap with a mesh back and a snap at the rear.','clothing','shirt',7500,7500,3750,false,1,false,true,true,'head','{}'),
('newsboy_cap','Newsboy Cap','A full, puffed eight-panel cap with a wide, stiff peak.','clothing','shirt',13000,13000,6500,false,1,false,true,true,'head','{}'),
('ivy_cap','Ivy Cap','A soft, low-crowned cap with a short peak and no button.','clothing','shirt',11500,11500,5750,false,1,false,true,true,'head','{}')
on conflict(slug) do nothing;

insert into public.shop_items(shop_id,item_id,buy_price,sell_price,stock,is_available)
select s.id,i.id,i.buy_price,i.sell_price,null,true from public.shops s cross join public.inventory_items i
where s.category='clothing' and i.slug in ('flat_cap','trucker_cap','newsboy_cap','ivy_cap')
on conflict(shop_id,item_id) do nothing;

insert into public.content_items(id,category,slot_type,art_key,price_minor,verify,stackable)
select slug,'outfit',equipment_slot,slug,buy_price,true,false from public.inventory_items
where slug in ('flat_cap','trucker_cap','newsboy_cap','ivy_cap') on conflict(id) do nothing;

do $$
begin
  if exists (select 1 from public.inventory_items where equipment_slot in ('head','top','bottom','shoes') and (buy_price < 7000 or buy_price > 20000)) then
    raise exception 'Clothing buy prices must stay between 7000 and 20000';
  end if;
end $$;

notify pgrst,'reload schema';
