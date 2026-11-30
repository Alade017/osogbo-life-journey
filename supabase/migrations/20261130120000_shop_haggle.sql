-- Shop haggling: the shopkeeper quotes a discount that is stored server-side,
-- so the client can never choose its own price. An offer lasts 10 minutes and
-- is spent by the next successful purchase of that item at that shop.

create table if not exists public.shop_haggle_offers (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters(id) on delete cascade,
  shop_item_id uuid not null references public.shop_items(id) on delete cascade,
  -- 0 means the shopkeeper refused to bargain; that quote still blocks re-rolling.
  discount_pct integer not null check (discount_pct between 0 and 15),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists shop_haggle_offers_lookup_idx
  on public.shop_haggle_offers (character_id, shop_item_id, created_at desc);

alter table public.shop_haggle_offers enable row level security;
-- No policies: only the security definer functions below read or write this table.

create or replace function public.haggle_shop_item(p_shop_item_id uuid, p_request_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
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
  if not found or not public._economy_shop_is_open(shop,c.game_time_hour) then raise exception 'This shop is closed'; end if;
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
end $$;

create or replace function public.purchase_shop_item(p_shop_item_id uuid,p_quantity integer,p_request_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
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
  if not found or not public._economy_shop_is_open(shop,c.game_time_hour) then raise exception 'This shop is closed'; end if;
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
end $$;
