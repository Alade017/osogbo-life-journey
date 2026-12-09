-- Osun Mall: food court counters, pharmacy and leisure (cinema and arcade).
-- Food court counters are game places eaten at with eat_at_place (seated at a table).

insert into public.game_places(slug,location_id,name,category,description,origin,disclosure,sort_order,
  meal_price,hunger_restore,happiness_gain)
select v.slug,l.id,v.name,v.category,v.description,'fictional',
  'Fictional game venue; OSOGBO LIFE is not affiliated with any real business.',v.sort_order,
  v.price,v.hunger,v.happy
from public.locations l
cross join (values
  ('osun-mall-jollof-corner','Jollof Corner','restaurant','Party jollof with fried plantain and chicken.',1500,30,4,10),
  ('osun-mall-amala-bowl','Amala Bowl','restaurant','Amala and ewedu with gbegiri and assorted meat.',1700,35,5,11),
  ('osun-mall-small-chops','Small Chops Stall','food','Puff-puff, samosa and spring rolls, sold by the plate.',1000,20,4,12),
  ('osun-mall-suya-grill','Suya Grill','food','Spiced suya skewers with onions and tomato.',1200,25,4,13),
  ('osun-mall-juice-bar','Fresh Juice Bar','drinks','Chilled zobo, kunu and fruit juice.',500,8,3,14)
) as v(slug,name,category,description,price,hunger,happy,sort_order)
where l.slug='osun-mall'
on conflict (slug) do update set name=excluded.name,category=excluded.category,
  description=excluded.description,meal_price=excluded.meal_price,hunger_restore=excluded.hunger_restore,
  happiness_gain=excluded.happiness_gain,sort_order=excluded.sort_order,location_id=excluded.location_id;

-- Pharmacy: a shop with its own counter place and medicine items.
insert into public.game_places(slug,location_id,name,category,description,origin,disclosure,sort_order,
  meal_price,hunger_restore,happiness_gain)
select 'osun-mall-pharmacy-counter',l.id,'Osun Mall pharmacy','pharmacy',
  'Medicines and first-aid supplies at the pharmacy counter.','fictional',
  'Fictional game venue; OSOGBO LIFE is not affiliated with any real business.',20,null,0,0
from public.locations l where l.slug='osun-mall'
on conflict (slug) do update set name=excluded.name,location_id=excluded.location_id;

insert into public.shops(slug,name,location_id,game_place_id,category,opening_hour,closing_hour)
select 'osun-mall-pharmacy','Osun Mall pharmacy',l.id,g.id,'pharmacy',8,21
from public.locations l join public.game_places g on g.location_id=l.id and g.slug='osun-mall-pharmacy-counter'
where l.slug='osun-mall'
on conflict (slug) do update set location_id=excluded.location_id,game_place_id=excluded.game_place_id,is_open=true;

insert into public.inventory_items(slug,name,description,category,icon,value,stackable,max_stack,usable,
  equippable,effects,buy_price,sell_price,sellable)
values
  ('paracetamol_pack','Paracetamol (pack)','A pack of tablets for headaches and fever.','miscellaneous',
    'package',900,true,10,true,false,'{"stat_changes":{"health":12},"time_minutes":5}',900,0,false),
  ('antimalarial_pack','Antimalarial tablets','A course of tablets for malaria prevention.','miscellaneous',
    'package',2500,true,5,true,false,'{"stat_changes":{"health":25},"time_minutes":5}',2500,0,false),
  ('first_aid_kit','First-aid kit','Bandages, antiseptic and dressings for minor injuries.','miscellaneous',
    'package',3500,true,3,true,false,'{"stat_changes":{"health":40},"time_minutes":10}',3500,0,false)
on conflict (slug) do nothing;

insert into public.shop_items(shop_id,item_id,buy_price,minimum_quantity)
select s.id,i.id,i.buy_price,1
from public.shops s cross join public.inventory_items i
where s.slug='osun-mall-pharmacy' and i.slug in ('paracetamol_pack','antimalarial_pack','first_aid_kit','water_bottle')
on conflict (shop_id,item_id) do update set buy_price=excluded.buy_price,is_available=true;

-- Cinema tickets and arcade plays: paid at the Osun Mall, they lift happiness and pass game time.
create or replace function public.mall_leisure_activity(p_activity text,p_request_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare uid uuid:=auth.uid(); cid uuid:=public._my_character_id(); c public.characters%rowtype;
  mall public.locations%rowtype; w public.wallets%rowtype;
  price bigint; minutes integer; gain integer; label text; result jsonb;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null then raise exception 'Request ID is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(cid::text||p_request_id::text,0));
  select er.result into result from public.economy_request_results er
    where er.character_id=cid and er.request_id=p_request_id and er.operation='mall_leisure';
  if found then return result; end if;
  case p_activity
    when 'cinema_ticket' then price:=2500; minutes:=150; gain:=8; label:='Cinema ticket';
    when 'arcade_play' then price:=500; minutes:=20; gain:=4; label:='Arcade play';
    else raise exception 'Unknown mall activity';
  end case;
  select * into c from public.characters where id=cid and user_id=uid for update;
  if not found then raise exception 'Character not found'; end if;
  select * into mall from public.locations where slug='osun-mall';
  if c.current_location_id is distinct from mall.id then raise exception 'Travel to the Osun Mall first'; end if;
  update public.wallets set balance=balance-price,total_expenses=total_expenses+price
    where character_id=cid and user_id=uid and balance>=price returning * into w;
  if not found then raise exception 'Not enough in-game Naira (% needed)',price; end if;
  update public.characters set happiness=least(100,happiness+gain) where id=cid;
  insert into public.transactions(user_id,wallet_id,character_id,amount,kind,category,description)
    values(uid,w.id,cid,price,'expense','entertainment',label||' at Osun Mall');
  perform public._advance_character_game_time(cid,minutes);
  result:=jsonb_build_object('activity',label,'cost',price,'happiness_gained',gain,'minutes',minutes,'cash',w.balance);
  insert into public.economy_request_results(character_id,request_id,operation,result)
    values(cid,p_request_id,'mall_leisure',result);
  return result;
end $$;
