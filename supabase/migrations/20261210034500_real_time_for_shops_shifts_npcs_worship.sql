-- Opening and schedule checks use real Africa/Lagos time (world_clock), not each character's game clock.
-- Game time still drives tasks and actions (eating, travel, sleep); see src/lib/time-policy.ts.
-- Changed: shop open checks (haggle, purchase, sell), career shift window, NPC availability and
-- routine windows, and worship prayer windows and daily limits.

CREATE OR REPLACE FUNCTION public.haggle_shop_item(p_shop_item_id uuid, p_request_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid:=auth.uid(); cid uuid:=public._my_character_id(); c public.characters%rowtype;
  offer public.shop_items%rowtype; shop public.shops%rowtype; item public.inventory_items%rowtype;
  price bigint; pct integer; quote public.shop_haggle_offers%rowtype; result jsonb;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null then raise exception 'Haggle request ID is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(cid::text||p_request_id::text,0));
  select er.result into result from public.economy_request_results er
    where er.character_id=cid and er.request_id=p_request_id and er.operation='shop_haggle';
  if found then return result; end if;
  select * into c from public.characters where id=cid and user_id=uid for update;
  if not found then raise exception 'Character not found'; end if;
  select * into offer from public.shop_items where id=p_shop_item_id and is_available;
  if not found then raise exception 'This item is no longer available'; end if;
  select * into shop from public.shops where id=offer.shop_id;
  if not found or not public._economy_shop_is_open(shop,(public.world_clock()->>'hour')::int) then raise exception 'This shop is closed'; end if;
  if c.current_location_id is distinct from shop.location_id then raise exception 'Travel to this shop before haggling'; end if;
  select * into item from public.inventory_items where id=offer.item_id;
  if not found then raise exception 'Item not found'; end if;
  price:=coalesce(offer.buy_price,item.buy_price);
  if price is null or price<=0 then raise exception 'This item is not for sale'; end if;

  -- One live quote per character and item: a fresh quote is never rolled while one is open.
  select * into quote from public.shop_haggle_offers h
    where h.character_id=cid and h.shop_item_id=offer.id and h.used_at is null and h.expires_at>now()
    order by h.created_at desc limit 1;
  if not found then
    -- Roughly one in three shopkeepers refuses; otherwise 3% to 12% off.
    pct:=case when random()<0.33 then 0 else 3+floor(random()*10)::integer end;
    insert into public.shop_haggle_offers(character_id,shop_item_id,discount_pct,expires_at)
      values(cid,offer.id,pct,now()+interval '10 minutes') returning * into quote;
  end if;

  result:=jsonb_build_object('item',item.name,'discount_pct',quote.discount_pct,
    'list_price',price,'unit_price',floor(price*(100-quote.discount_pct)/100.0)::bigint,
    'expires_at',quote.expires_at);
  insert into public.economy_request_results(character_id,request_id,operation,result)
    values(cid,p_request_id,'shop_haggle',result);
  return result;
end $function$;

CREATE OR REPLACE FUNCTION public.purchase_shop_item(p_shop_item_id uuid, p_quantity integer, p_request_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid:=auth.uid(); cid uuid:=public._my_character_id(); c public.characters%rowtype;
  w public.wallets%rowtype; offer public.shop_items%rowtype; shop public.shops%rowtype;
  item public.inventory_items%rowtype; owned public.player_inventory%rowtype;
  price bigint; total bigint; cash_after bigint; result jsonb;
  haggle public.shop_haggle_offers%rowtype; haggle_found boolean:=false;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null then raise exception 'Purchase request ID is required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(cid::text||p_request_id::text,0));
  select er.result into result from public.economy_request_results er
    where er.character_id=cid and er.request_id=p_request_id and er.operation='shop_purchase';
  if found then return result; end if;
  if p_quantity is null or p_quantity<1 or p_quantity>99 then raise exception 'Choose a quantity from 1 to 99'; end if;
  select * into c from public.characters where id=cid and user_id=uid for update;
  if not found then raise exception 'Character not found'; end if;
  select * into offer from public.shop_items where id=p_shop_item_id and is_available for update;
  if not found then raise exception 'This item is no longer available'; end if;
  perform public._validate_shop_minimum(offer,p_quantity);
  select * into shop from public.shops where id=offer.shop_id;
  if not found or not public._economy_shop_is_open(shop,(public.world_clock()->>'hour')::int) then raise exception 'This shop is closed'; end if;
  if c.current_location_id is distinct from shop.location_id then raise exception 'Travel to this shop before purchasing'; end if;
  select * into item from public.inventory_items where id=offer.item_id;
  if not found then raise exception 'Item not found'; end if;
  price:=coalesce(offer.buy_price,item.buy_price);
  if price is null or price<=0 then raise exception 'This item is not for sale'; end if;
  -- An open, successful haggle quote applies once, to this purchase.
  select * into haggle from public.shop_haggle_offers h
    where h.character_id=cid and h.shop_item_id=offer.id and h.used_at is null
      and h.expires_at>now() and h.discount_pct>0
    order by h.created_at desc limit 1 for update;
  haggle_found:=found;
  if haggle_found then
    price:=floor(price*(100-haggle.discount_pct)/100.0)::bigint;
  end if;
  if not item.stackable and p_quantity<>1 then raise exception 'This item can only be purchased one at a time'; end if;
  if p_quantity>item.max_stack then raise exception 'That quantity exceeds the item stack limit'; end if;
  if offer.stock is not null and offer.stock<p_quantity then raise exception 'Not enough stock'; end if;
  total:=price*p_quantity;
  select * into w from public.wallets where character_id=cid and user_id=uid for update;
  if not found or w.balance<total then raise exception 'Insufficient cash'; end if;
  select * into owned from public.player_inventory where character_id=cid and item_id=item.id for update;
  if found and owned.quantity+p_quantity>item.max_stack then raise exception 'Your inventory stack is full'; end if;
  cash_after:=w.balance-total;
  update public.wallets set balance=cash_after,total_expenses=total_expenses+total where id=w.id;
  insert into public.player_inventory(user_id,character_id,item_id,quantity) values(uid,cid,item.id,p_quantity)
    on conflict(character_id,item_id) do update set quantity=public.player_inventory.quantity+excluded.quantity;
  if offer.stock is not null then update public.shop_items set stock=stock-p_quantity where id=offer.id; end if;
  if haggle_found then
    update public.shop_haggle_offers set used_at=now() where id=haggle.id;
  end if;
  insert into public.transactions(user_id,wallet_id,character_id,amount,kind,category,description,
    transaction_type,account,source,destination,balance_after,metadata)
  values(uid,w.id,cid,total,'expense','purchase','Bought '||item.name||' x'||p_quantity,'purchase','cash',
    shop.name,'inventory',cash_after,jsonb_build_object('shop_id',shop.id,'shop_item_id',offer.id,
    'item_id',item.id,'quantity',p_quantity,'unit_price',price,'request_id',p_request_id,
    'minimum_quantity',offer.minimum_quantity,'haggle_discount_pct',coalesce(haggle.discount_pct,0)));
  perform public._advance_character_game_time(cid,greatest(2,p_quantity*2));
  result:=jsonb_build_object('item',item.name,'quantity',p_quantity,'unit_price',price,'total',total,
    'cash',cash_after,'minimum_quantity',offer.minimum_quantity,
    'haggle_discount_pct',coalesce(haggle.discount_pct,0));
  insert into public.economy_request_results(character_id,request_id,operation,result)
    values(cid,p_request_id,'shop_purchase',result);
  return result;
end $function$;

CREATE OR REPLACE FUNCTION public.sell_inventory_item(p_shop_id uuid, p_inventory_id uuid, p_quantity integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid := auth.uid(); cid uuid := public._my_character_id(); c public.characters%rowtype;
  w public.wallets%rowtype; shop public.shops%rowtype; offer public.shop_items%rowtype;
  owned public.player_inventory%rowtype; item public.inventory_items%rowtype;
  price bigint; total bigint; cash_after bigint; clock jsonb;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 99 then raise exception 'Choose a quantity from 1 to 99'; end if;
  select * into c from public.characters where id = cid and user_id = uid for update;
  if not found then raise exception 'Character not found'; end if;
  select * into shop from public.shops where id = p_shop_id and is_open for share;
  if not found or not public._economy_shop_is_open(shop, (public.world_clock()->>'hour')::int) then raise exception 'This shop is closed'; end if;
  if c.current_location_id is distinct from shop.location_id then raise exception 'Travel to this shop before selling'; end if;
  select * into owned from public.player_inventory where id = p_inventory_id and character_id = cid and user_id = uid for update;
  if not found or owned.quantity < p_quantity then raise exception 'You do not own that quantity'; end if;
  select * into item from public.inventory_items where id = owned.item_id;
  if not found or not item.sellable then raise exception 'This item cannot be sold'; end if;
  if exists (select 1 from public.player_equipment where character_id = cid and item_id = item.id) then
    raise exception 'Unequip this item before selling it';
  end if;
  select * into offer from public.shop_items where shop_id = shop.id and item_id = item.id and is_available for update;
  if not found then raise exception 'This shop does not buy that item'; end if;
  price := coalesce(offer.sell_price, item.sell_price);
  if price <= 0 then raise exception 'This item has no sale price'; end if;
  total := price * p_quantity;
  select * into w from public.wallets where character_id = cid and user_id = uid for update;
  if not found then raise exception 'Wallet not found'; end if;
  cash_after := w.balance + total;
  update public.wallets set balance = cash_after, total_income = total_income + total where id = w.id;
  if owned.quantity = p_quantity then delete from public.player_inventory where id = owned.id;
  else update public.player_inventory set quantity = quantity - p_quantity where id = owned.id; end if;
  if offer.stock is not null then update public.shop_items set stock = stock + p_quantity where id = offer.id; end if;
  insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category,
    description, transaction_type, account, source, destination, balance_after, metadata)
  values (uid, w.id, cid, total, 'income', 'sale', 'Sold ' || item.name || ' x' || p_quantity,
    'sale', 'cash', 'inventory', shop.name, cash_after,
    jsonb_build_object('shop_id', shop.id, 'shop_item_id', offer.id, 'item_id', item.id,
      'quantity', p_quantity, 'unit_price', price));
  clock := public._advance_character_game_time(cid, greatest(2, p_quantity * 2));
  return jsonb_build_object('item', item.name, 'quantity', p_quantity, 'unit_price', price,
    'total', total, 'cash', cash_after, 'game_time', clock);
end $function$;

CREATE OR REPLACE FUNCTION public.start_career_shift()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare cid uuid:=public._my_character_id(); player public.characters%rowtype;
 employment public.character_jobs%rowtype; job public.jobs%rowtype; shift public.career_shifts%rowtype; refreshed integer;
begin
  if cid is null or auth.uid() is null then raise exception 'Sign in and create a character first'; end if;
  select * into player from public.characters where id=cid and user_id=auth.uid() for update;
  if not found then raise exception 'Character not found'; end if;
  select cj.* into employment from public.character_jobs cj join public.jobs j on j.id=cj.job_id
    where cj.character_id=cid and cj.is_current and j.career_path_slug is not null for update of cj;
  if not found then raise exception 'Apply for a career first'; end if;
  select * into job from public.jobs where id=employment.job_id and is_available;
  if not found then raise exception 'Career is unavailable'; end if;
  if player.current_location_id is distinct from job.location_id then raise exception 'Travel to your workplace first'; end if;
  select * into shift from public.career_shifts where character_id=cid and status='active' for update;
  if found then return jsonb_build_object('id',shift.id,'step_count',shift.step_count,'status',shift.status); end if;
  if (public.world_clock()->>'hour')::int<job.shift_start_hour or (public.world_clock()->>'hour')::int>=job.shift_end_hour then
    raise exception 'This workplace is open for shifts from %:00 to %:00',job.shift_start_hour,job.shift_end_hour;
  end if;
  if employment.last_performed_at is not null and now()<employment.last_performed_at+make_interval(mins=>job.cooldown_minutes) then
    raise exception 'Your next shift is still on cooldown';
  end if;
  refreshed:=public._refresh_energy(cid);
  if refreshed<job.energy_cost then raise exception 'Not enough energy'; end if;
  update public.characters set energy=refreshed-job.energy_cost where id=cid;
  insert into public.career_shifts(user_id,character_id,character_job_id,location_id,path_slug,rank_level)
    values(auth.uid(),cid,employment.id,job.location_id,job.career_path_slug,employment.career_level)
    returning * into shift;
  return jsonb_build_object('id',shift.id,'step_count',0,'status','active');
end $function$;

CREATE OR REPLACE FUNCTION public.interact_with_npc(p_npc_id text, p_action text, p_request_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  uid uuid := auth.uid(); player public.characters%rowtype; npc public.npc_definitions%rowtype;
  rel public.character_npc_relationships%rowtype; action_gain int := 0; next_day int;
  target_id uuid; target_slug text; available boolean; accepted boolean := true;
  result_message text; event_id uuid; points_today int;
  world_hour int := (public.world_clock()->>'hour')::int;
  world_weekday int := (public.world_clock()->>'weekday')::int;
begin
  if uid is null then raise exception 'Sign in to interact'; end if;
  if p_request_id is null then raise exception 'Interaction request ID is required'; end if;
  if p_action is null or p_action not in ('greet','work','events','interests','joke','compliment','help','invite','romance','end') then raise exception 'Unknown social interaction'; end if;
  select * into player from public.characters where user_id=uid for update;
  if not found then raise exception 'Create a character first'; end if;
  select id into event_id from public.npc_interaction_events where character_id=player.id and request_id=p_request_id;
  if event_id is not null then
    return (select jsonb_build_object('event_id',e.id,'accepted',e.accepted,'message',e.message,'duplicate',true)
      from public.npc_interaction_events e where e.id=event_id);
  end if;
  select * into npc from public.npc_definitions where id=p_npc_id;
  if not found then raise exception 'This person is not available'; end if;
  select * into rel from public.character_npc_relationships where character_id=player.id and npc_id=npc.id for update;
  if not found then
    insert into public.character_npc_relationships(user_id,character_id,npc_id)
      values(uid,player.id,npc.id) returning * into rel;
  end if;
  select coalesce((
    select part->>'place'
    from jsonb_array_elements(npc.routine) with ordinality as entries(part, seq)
    where world_hour >= (part->>'start')::int
      and world_hour < (part->>'end')::int
      and (not (part ? 'weekdays') or
        (jsonb_typeof(part->'weekdays') = 'array' and
         (part->'weekdays') @> jsonb_build_array(world_weekday)))
    order by (part ? 'weekdays') desc, seq
    limit 1
  ), 'home') into target_slug;
  target_id := case target_slug when 'work' then npc.work_location_id when 'home' then npc.home_location_id
    when 'market' then (select id from public.locations where slug='oja-oba')
    when 'park' then (select id from public.locations where slug='cultural-district')
    else npc.home_location_id end;
  target_id := coalesce(target_id, npc.home_location_id);
  available := world_hour >= 7 and world_hour < 22;
  if p_action <> 'end' and (not available or target_id is null or player.current_location_id is distinct from target_id) then
    raise exception 'Travel to where this person is and meet while they are available';
  end if;
  if p_action='end' then result_message := 'You say goodbye for now.';
  elsif p_action='invite' and (rel.friendship < 40 or rel.trust < 25 or rel.conflict >= 50) then
    accepted := false; result_message := 'You need a stronger friendship before inviting them along.';
  elsif p_action='romance' and (rel.meetings < 4 or rel.friendship < 55 or rel.trust < 40 or rel.conflict >= 30) then
    accepted := false; result_message := 'It feels too soon for that. Keep building trust and friendship first.';
  elsif rel.conflict >= 70 and p_action <> 'greet' then
    accepted := false; result_message := npc.name || ' needs some space right now.';
  elsif npc.personality='reserved' and p_action in ('joke','compliment','romance') and rel.friendship < 25 then
    accepted := false; result_message := npc.name || ' seems uncomfortable. A simple greeting may work better.';
  else
    result_message := case
      when p_action='invite' then npc.name || ' is glad you thought of them. You make plans to attend together.'
      when p_action='interests' and npc.personality in ('thoughtful','creative') then npc.name || ' lights up as you talk about a favourite subject.'
      when p_action='joke' and npc.personality in ('playful','warm') then npc.name || ' laughs and shares a joke back.'
      when p_action='help' then npc.name || ' appreciates your offer and trusts you a little more.'
      else 'You spent time with ' || npc.name || '.' end;
    action_gain := case
      when p_action='interests' and npc.personality in ('thoughtful','creative') then 6
      when p_action='interests' then 4
      when p_action='joke' and npc.personality in ('playful','warm') then 6
      when p_action='joke' then 2
      when p_action='help' then 7 when p_action='invite' then 5
      when p_action='work' then 5 when p_action='events' then 4
      when p_action='compliment' then 4 when p_action='romance' then 5 else 2 end;
  end if;
  -- Request keys make retries idempotent; daily caps prevent relationship farming.
  next_day := case when rel.daily_points_day=player.game_day then rel.daily_points else 0 end;
  points_today := least(action_gain, greatest(0,12-next_day));
  if accepted and p_action <> 'end' then
    update public.character_npc_relationships set
      friendship=least(100,friendship + case when p_action='romance' then 0 else points_today end),
      trust=least(100,trust + case when p_action='help' then least(4,points_today) when p_action in ('interests','work','invite') then least(2,points_today) else 0 end),
      romance=least(100,romance + case when p_action='romance' then least(3,points_today) else 0 end),
      meetings=meetings + case when last_interaction_day is distinct from player.game_day then 1 else 0 end,
      last_interaction_day=player.game_day,last_interaction_text=initcap(replace(p_action,'_',' ')),
      daily_points=next_day+points_today,daily_points_day=player.game_day,updated_at=now()
    where id=rel.id returning * into rel;
  elsif not accepted then
    update public.character_npc_relationships set conflict=least(100,conflict+1),updated_at=now()
      where id=rel.id returning * into rel;
  end if;
  insert into public.npc_interaction_events(user_id,character_id,npc_id,request_id,action,accepted,message,game_day)
    values(uid,player.id,npc.id,p_request_id,p_action,accepted,result_message,player.game_day)
    returning id into event_id;
  return jsonb_build_object('event_id',event_id,'accepted',accepted,'message',result_message,
    'friendship',rel.friendship,'romance',rel.romance,'trust',rel.trust,'conflict',rel.conflict,'meetings',rel.meetings,'duplicate',false);
end;
$function$;

CREATE OR REPLACE FUNCTION public.complete_worship_prayer(p_place_slug text, p_prayer text, p_request_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  location_id uuid;
  today integer;
  weekday integer;
  clock_minute integer;
  wallet public.wallets%rowtype;
  bonus bigint;
  cash_after bigint;
  due_weekdays integer[];
  due_start integer;
  due_end integer;
  slug_text text := btrim(coalesce(p_place_slug, ''));
  prayer_text text := btrim(coalesce(p_prayer, ''));
  result jsonb;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null or slug_text = '' or prayer_text = '' then
    raise exception 'Choose a place and a prayer, and include a request ID';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(cid::text || p_request_id::text, 0));
  select er.result into result
  from public.economy_request_results er
  where er.character_id = cid and er.request_id = p_request_id and er.operation = 'worship_prayer';
  if found then return result; end if;

  select w.bonus_minor into bonus
  from public.worship_places w
  where w.slug = slug_text and w.active;
  if bonus is null then raise exception 'Prayers are not held at this place'; end if;

  select t.weekdays, t.start_minute, t.end_minute
  into due_weekdays, due_start, due_end
  from public.worship_prayer_times t
  where t.place_slug = slug_text and t.prayer = prayer_text;
  if not found then raise exception 'This prayer is not held at this place'; end if;

  -- Prayer times follow real Lagos time (world_clock), not the character's game clock.
  select c.current_location_id into location_id
  from public.characters c
  where c.id = cid;
  today := (public.world_clock()->>'day')::int;
  weekday := (public.world_clock()->>'weekday')::int;
  clock_minute := (public.world_clock()->>'hour')::int * 60 + (public.world_clock()->>'minute')::int;
  if not exists (
    select 1 from public.locations l
    where l.id = location_id and l.slug = slug_text and l.is_active
  ) then
    raise exception 'Go to this place to pray';
  end if;

  if not (weekday = any(due_weekdays)) or clock_minute < due_start or clock_minute >= due_end then
    raise exception 'This prayer is not due right now';
  end if;

  if exists (
    select 1 from public.worship_prayers p
    where p.character_id = cid and p.place_slug = slug_text
      and p.game_day = today and p.prayer = prayer_text
  ) then
    raise exception 'You have already prayed this prayer today';
  end if;

  select * into wallet
  from public.wallets
  where character_id = cid and user_id = uid
  for update;
  if not found then raise exception 'No wallet found for this character'; end if;

  cash_after := wallet.balance + bonus;
  update public.wallets
  set balance = cash_after, total_income = total_income + bonus
  where id = wallet.id;

  insert into public.worship_prayers(character_id, user_id, place_slug, game_day, prayer, bonus_minor)
  values (cid, uid, slug_text, today, prayer_text, bonus);

  insert into public.transactions(
    user_id, wallet_id, character_id, amount, kind, category, description,
    transaction_type, account, source, destination, balance_after, metadata
  )
  values (
    uid, wallet.id, cid, bonus, 'income', 'community',
    'Prayer bonus at ' || slug_text || ' (' || prayer_text || ')',
    'income', 'cash', 'game', slug_text, cash_after,
    jsonb_build_object('request_id', p_request_id, 'game_day', today, 'prayer', prayer_text)
  );

  result := jsonb_build_object(
    'bonus', bonus, 'cash', cash_after, 'gameDay', today, 'prayer', prayer_text
  );
  insert into public.economy_request_results(character_id, request_id, operation, result)
  values (cid, p_request_id, 'worship_prayer', result);
  return result;
end
$function$;
