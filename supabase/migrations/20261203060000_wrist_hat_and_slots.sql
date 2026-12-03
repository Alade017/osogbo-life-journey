-- New equipment slots: face, neck and wrist. Hats and wrist accessories join the clothing shop.
-- Equip and unequip accept the new slots; the item and equipment tables accept them as valid.

alter table public.inventory_items drop constraint inventory_items_equipment_slot_valid;
alter table public.inventory_items add constraint inventory_items_equipment_slot_valid
  check (equipment_slot is null or equipment_slot = any (array['head','face','neck','top','bottom','shoes','wrist','accessory']));

alter table public.player_equipment drop constraint player_equipment_slot_check;
alter table public.player_equipment add constraint player_equipment_slot_check
  check (slot = any (array['head','face','neck','top','bottom','shoes','wrist','accessory']));

create or replace function public.equip_inventory_item(p_inventory_id uuid, p_slot text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  cid uuid := public._my_character_id();
  inv public.player_inventory%rowtype;
  item public.inventory_items%rowtype;
  old_equipment public.player_equipment%rowtype;
  new_time jsonb;
begin
  if auth.uid() is null or cid is null then raise exception 'No character'; end if;
  if p_slot not in ('head','face','neck','top','bottom','shoes','wrist','accessory') then raise exception 'Invalid equipment slot'; end if;
  perform 1 from public.characters where id = cid and user_id = auth.uid() for update;
  select * into inv from public.player_inventory where id = p_inventory_id and character_id = cid and user_id = auth.uid() for update;
  if not found or inv.quantity < 1 then raise exception 'You do not own this item'; end if;
  select * into item from public.inventory_items where id = inv.item_id;
  if not found or not item.equippable or item.equipment_slot <> p_slot then raise exception 'This item cannot be equipped in that slot'; end if;
  if inv.quantity = 1 then delete from public.player_inventory where id = inv.id;
  else update public.player_inventory set quantity = quantity - 1 where id = inv.id; end if;
  select * into old_equipment from public.player_equipment where character_id = cid and slot = p_slot for update;
  if found then
    insert into public.player_inventory(user_id, character_id, item_id, quantity)
      values (auth.uid(), cid, old_equipment.item_id, 1)
      on conflict (character_id, item_id) do update set quantity = public.player_inventory.quantity + 1;
    delete from public.player_equipment where id = old_equipment.id;
  end if;
  insert into public.player_equipment(user_id, character_id, item_id, slot, durability)
    values (auth.uid(), cid, item.id, p_slot, 100);
  new_time := public._advance_character_game_time(cid, 2);
  return jsonb_build_object('item', item.name, 'slot', p_slot, 'game_time', new_time);
end $function$;

create or replace function public.unequip_item(p_slot text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare cid uuid := public._my_character_id(); equipped public.player_equipment%rowtype; item_name text; new_time jsonb;
begin
  if auth.uid() is null or cid is null then raise exception 'No character'; end if;
  if p_slot not in ('head','face','neck','top','bottom','shoes','wrist','accessory') then raise exception 'Invalid equipment slot'; end if;
  perform 1 from public.characters where id = cid and user_id = auth.uid() for update;
  select * into equipped from public.player_equipment where character_id = cid and user_id = auth.uid() and slot = p_slot for update;
  if not found then raise exception 'There is no item equipped in that slot'; end if;
  select name into item_name from public.inventory_items where id = equipped.item_id;
  insert into public.player_inventory(user_id, character_id, item_id, quantity)
    values (auth.uid(), cid, equipped.item_id, 1)
    on conflict (character_id, item_id) do update set quantity = public.player_inventory.quantity + 1;
  delete from public.player_equipment where id = equipped.id;
  new_time := public._advance_character_game_time(cid, 2);
  return jsonb_build_object('item', item_name, 'slot', p_slot, 'game_time', new_time);
end $function$;

insert into public.inventory_items(slug,name,description,category,icon,value,buy_price,sell_price,stackable,max_stack,usable,sellable,equippable,equipment_slot,effects) values
('beanie','Knit Beanie','A warm ribbed knit beanie.','clothing','shirt',7500,7500,3750,false,1,false,true,true,'head','{}'),
('bucket_hat','Bucket Hat','A wide-brimmed cotton bucket hat for the sun.','clothing','shirt',9000,9000,4500,false,1,false,true,true,'head','{}'),
('beret','Wool Beret','A soft tilted beret with a small stalk.','clothing','shirt',11000,11000,5500,false,1,false,true,true,'head','{}'),
('bangle','Gold Bangle','A polished gold-tone bangle.','clothing','shirt',4000,4000,2000,false,1,false,true,true,'wrist','{}'),
('beaded_bracelet','Beaded Bracelet','A stretch bracelet of coloured beads.','clothing','shirt',2000,2000,1000,false,1,false,true,true,'wrist','{}')
on conflict(slug) do nothing;

insert into public.shop_items(shop_id,item_id,buy_price,sell_price,stock,is_available)
select s.id,i.id,i.buy_price,i.sell_price,null,true from public.shops s cross join public.inventory_items i
where s.category='clothing' and i.slug in ('beanie','bucket_hat','beret','bangle','beaded_bracelet')
on conflict(shop_id,item_id) do nothing;

insert into public.content_items(id,category,slot_type,art_key,price_minor,verify,stackable)
select slug,'outfit',equipment_slot,slug,buy_price,true,false from public.inventory_items
where slug in ('beanie','bucket_hat','beret','bangle','beaded_bracelet') on conflict(id) do nothing;

do $$
begin
  if exists (select 1 from public.inventory_items where equipment_slot in ('head','top','bottom','shoes') and (buy_price < 7000 or buy_price > 20000)) then
    raise exception 'Clothing buy prices must stay between 7000 and 20000';
  end if;
  if exists (select 1 from public.inventory_items where equipment_slot in ('face','neck','wrist','accessory') and (buy_price < 2000 or buy_price > 10000)) then
    raise exception 'Accessory buy prices must stay between 2000 and 10000';
  end if;
end $$;

notify pgrst,'reload schema';
