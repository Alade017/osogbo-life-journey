-- New equipment slots: hair (headbands, clips, scrunchies), ear (earrings), hand (rings),
-- leg (anklets, socks). Equip and unequip accept them, and the item and equipment tables store them.

alter table public.inventory_items drop constraint inventory_items_equipment_slot_valid;
alter table public.inventory_items add constraint inventory_items_equipment_slot_valid
  check (equipment_slot is null or equipment_slot = any (array['head','hair','face','ear','neck','top','bottom','shoes','wrist','hand','leg','accessory']));

alter table public.player_equipment drop constraint player_equipment_slot_check;
alter table public.player_equipment add constraint player_equipment_slot_check
  check (slot = any (array['head','hair','face','ear','neck','top','bottom','shoes','wrist','hand','leg','accessory']));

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
  if p_slot not in ('head','hair','face','ear','neck','top','bottom','shoes','wrist','hand','leg','accessory') then raise exception 'Invalid equipment slot'; end if;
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
  if p_slot not in ('head','hair','face','ear','neck','top','bottom','shoes','wrist','hand','leg','accessory') then raise exception 'Invalid equipment slot'; end if;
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

notify pgrst,'reload schema';
