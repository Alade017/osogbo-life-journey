-- Car purchases take a request ID so a retried click cannot charge the wallet twice.
-- Replaces the one-argument version from 20261202042151_car_ownership.

drop function if exists public.buy_dealership_vehicle(text);

create or replace function public.buy_dealership_vehicle(p_model_id text, p_request_id uuid)
returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare
  cid uuid := public._my_character_id();
  player public.characters%rowtype;
  vehicle public.dealership_vehicles%rowtype;
  showroom_id uuid;
  payment public.wallets%rowtype;
  new_id uuid;
  result jsonb;
begin
  if cid is null then raise exception 'No character'; end if;
  if p_request_id is null then raise exception 'Include a request ID'; end if;

  perform pg_advisory_xact_lock(hashtextextended(cid::text || p_request_id::text, 0));
  select er.result into result from public.economy_request_results er
    where er.character_id = cid and er.request_id = p_request_id and er.operation = 'buy_dealership_vehicle';
  if found then return result; end if;

  select * into player from public.characters where id = cid and user_id = auth.uid() for update;
  if not found then raise exception 'Character not found'; end if;
  select * into vehicle from public.dealership_vehicles where model_id = p_model_id and is_active;
  if not found then raise exception 'That car is not for sale'; end if;
  select id into showroom_id from public.locations where slug = 'car-dealership' and is_active;
  if player.current_location_id is distinct from showroom_id then
    raise exception 'Go to PrimeRide to buy a car';
  end if;

  update public.wallets set balance = balance - vehicle.price,
    total_expenses = total_expenses + vehicle.price
    where character_id = cid and user_id = auth.uid() and balance >= vehicle.price
    returning * into payment;
  if not found then raise exception 'Not enough in-game Naira for this car (need %)', vehicle.price; end if;

  insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description, metadata)
    values (auth.uid(), payment.id, cid, vehicle.price, 'expense', 'purchase',
      'Bought ' || vehicle.name || ' at PrimeRide',
      jsonb_build_object('model_id', vehicle.model_id, 'destination', 'car-dealership'));

  insert into public.character_vehicles (character_id, user_id, model_id, price_paid)
    values (cid, auth.uid(), vehicle.model_id, vehicle.price)
    returning id into new_id;

  result := jsonb_build_object('vehicle_id', new_id, 'model_id', vehicle.model_id,
    'name', vehicle.name, 'price', vehicle.price, 'balance', payment.balance);
  insert into public.economy_request_results(character_id, request_id, operation, result)
    values (cid, p_request_id, 'buy_dealership_vehicle', result);
  return result;
end $function$;

revoke execute on function public.buy_dealership_vehicle(text, uuid) from public, anon;
grant execute on function public.buy_dealership_vehicle(text, uuid) to authenticated, service_role;
