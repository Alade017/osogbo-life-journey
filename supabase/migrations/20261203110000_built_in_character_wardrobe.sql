-- Built-in character wardrobe: every house has one, placed automatically and unsellable, like the phone.
-- Clicking it in the house opens the character customisation sheet. It replaces the Wooden Wardrobe in the shop.

insert into public.content_items(id,category,slot_type,art_key,price_minor,verify,stackable,is_active)
values ('character-wardrobe','furniture','wardrobe','wardrobe',0,true,false,true)
on conflict(id) do update set category=excluded.category, slot_type=excluded.slot_type,
  art_key=excluded.art_key, price_minor=0, is_active=true;

-- Leave the Wooden Wardrobe out of the shop. Players who already own one keep it.
update public.content_items set is_active=false where id='wooden-wardrobe';

-- Every house type gets a fixed wardrobe slot on the back wall.
update public.house_types set slots = slots || jsonb_build_array(
  jsonb_build_object('id','wardrobe','slot_type','wardrobe','x',84,'y',20))
where not exists (select 1 from jsonb_array_elements(slots) s where s->>'id'='wardrobe');

-- Give a player the built-in wardrobe for a house. Safe to run more than once.
create or replace function public._grant_built_in_wardrobe(p_player_id uuid, p_house_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if not exists (select 1 from public.player_items where player_id=p_player_id and item_id='character-wardrobe') then
    insert into public.player_items(player_id,item_id,source,is_stackable,quantity)
      values(p_player_id,'character-wardrobe','reward',false,1);
  end if;
  if not exists (select 1 from public.house_placements where player_house_id=p_house_id and slot='wardrobe') then
    insert into public.house_placements(player_house_id,item_id,slot,x,y,rotation_deg,floor)
      values(p_house_id,'character-wardrobe','wardrobe',84,20,0,0);
  end if;
end $function$;

create or replace function public._trg_grant_built_in_wardrobe()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  perform public._grant_built_in_wardrobe(new.player_id, new.id);
  return new;
end $function$;

drop trigger if exists player_houses_grant_built_in_wardrobe on public.player_houses;
create trigger player_houses_grant_built_in_wardrobe
  after insert on public.player_houses
  for each row execute function public._trg_grant_built_in_wardrobe();

-- Existing active and overdue houses get the wardrobe too.
do $$
declare h record;
begin
  for h in select id, player_id from public.player_houses where status in ('active','overdue') loop
    perform public._grant_built_in_wardrobe(h.player_id, h.id);
  end loop;
end $$;

-- The built-in wardrobe cannot be removed from a house.
create or replace function public.house_remove(p_player_id uuid, p_slot text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare house_row public.player_houses%rowtype; placement public.house_placements%rowtype; v_character_id uuid;
begin
  perform public._process_player_house_status(p_player_id);
  begin
    select * into house_row from public.player_houses where player_id=p_player_id and status='active' for update;
    if not found then raise exception 'NO_ACTIVE_HOUSE'; end if;
    select * into placement from public.house_placements where player_house_id=house_row.id and slot=p_slot;
    if found and placement.item_id='character-wardrobe' then raise exception 'BUILT_IN_ITEM'; end if;
    delete from public.house_placements where player_house_id=house_row.id and slot=p_slot returning * into placement;
    if not found then raise exception 'EMPTY_SLOT'; end if;
    if not exists(select 1 from public.player_items where player_id=p_player_id and item_id=placement.item_id and quantity>0)
      then raise exception 'NOT_OWNED'; end if;
    select id into v_character_id from public.characters where user_id=p_player_id;
    if v_character_id is not null then
      update public.home_items set placed=false,slot_id=null,updated_at=now()
        where home_items.character_id=v_character_id and item_id=placement.item_id;
    end if;
    perform public._audit_house_action(p_player_id,'house.remove',placement.item_id,'success',null,null,jsonb_build_object('slot',p_slot));
    return jsonb_build_object('ok',true,'state',public.get_house_state(p_player_id));
  exception when others then
    perform public._audit_house_action(p_player_id,'house.remove',null,'rejected',sqlerrm,null,jsonb_build_object('slot',p_slot));
    return public._house_error(sqlerrm);
  end;
end;
$function$;

notify pgrst,'reload schema';
