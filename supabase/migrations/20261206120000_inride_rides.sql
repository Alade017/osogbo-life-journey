-- InRide replaces the Okada rides app. NPC drivers take rides from wherever the rider is, including
-- inside a building or a house (the pick-up is the rider's current location). The fare is flat:
-- the rider offers, a driver accepts or counter-offers, and the rider accepts the counter or cancels.

-- 1. Remove the Okada rides. The table is empty; its history was removed with the transactions.
drop function if exists public.request_okada_ride(text, uuid);
drop function if exists public.okada_ride_sync();
drop function if exists public.okada_ride_cancel(uuid);
drop table if exists public.okada_ride_requests;
delete from public.town_service_prices where service = 'okada_ride';
alter table public.town_service_prices drop constraint if exists town_service_prices_service_check;
alter table public.town_service_prices
  add constraint town_service_prices_service_check check (service in ('inride_fare'));
insert into public.town_service_prices (service, amount_minor, active)
values ('inride_fare', 1000, true)
on conflict (service) do update set amount_minor = excluded.amount_minor, active = excluded.active;

-- 2. InRide trips.
create table public.inride_trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  character_id uuid not null references public.characters(id) on delete cascade,
  request_id uuid not null,
  pickup_location_id uuid not null references public.locations(id),
  destination_location_id uuid not null references public.locations(id),
  suggested_fare_minor bigint not null,
  offer_minor bigint not null,
  counter_minor bigint,
  agreed_fare_minor bigint,
  status text not null default 'searching' check (status in (
    'searching', 'counter_offer', 'driver_en_route', 'driver_arrived', 'riding', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  responded_at timestamptz,
  agreed_at timestamptz,
  arrived_at timestamptz,
  riding_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  unique (character_id, request_id)
);
create unique index inride_one_active_trip on public.inride_trips(character_id)
  where status in ('searching', 'counter_offer', 'driver_en_route', 'driver_arrived', 'riding');
alter table public.inride_trips enable row level security;
create policy "phone own inride trips" on public.inride_trips
  for select to authenticated using (user_id = (select auth.uid()));

-- 3. Money helpers (called by the functions below, never by the client).
create or replace function public._inride_charge(p_trip public.inride_trips, p_amount bigint)
returns boolean language plpgsql security definer set search_path = public as $$
declare wallet public.wallets%rowtype; cash_after bigint; dest_name text;
begin
  select * into wallet from public.wallets where character_id = p_trip.character_id and user_id = p_trip.user_id for update;
  if not found or wallet.balance < p_amount then return false; end if;
  cash_after := wallet.balance - p_amount;
  update public.wallets set balance = cash_after, total_expenses = total_expenses + p_amount where id = wallet.id;
  select name into dest_name from public.locations where id = p_trip.destination_location_id;
  insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description,
    transaction_type, account, source, destination, balance_after, metadata)
  values (p_trip.user_id, wallet.id, p_trip.character_id, p_amount, 'expense', 'transport',
    'InRide to ' || dest_name, 'purchase', 'cash', 'InRide', dest_name, cash_after,
    jsonb_build_object('trip_id', p_trip.id));
  return true;
end $$;

create or replace function public._inride_refund(p_trip public.inride_trips, p_amount bigint)
returns void language plpgsql security definer set search_path = public as $$
declare wallet public.wallets%rowtype; cash_after bigint; dest_name text;
begin
  select * into wallet from public.wallets where character_id = p_trip.character_id and user_id = p_trip.user_id for update;
  if not found then return; end if;
  cash_after := wallet.balance + p_amount;
  update public.wallets set balance = cash_after, total_expenses = greatest(total_expenses - p_amount, 0) where id = wallet.id;
  select name into dest_name from public.locations where id = p_trip.destination_location_id;
  insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description,
    transaction_type, account, source, destination, balance_after, metadata)
  values (p_trip.user_id, wallet.id, p_trip.character_id, p_amount, 'income', 'transport',
    'Refund: InRide to ' || dest_name, 'refund', 'cash', 'InRide', dest_name, cash_after,
    jsonb_build_object('trip_id', p_trip.id));
end $$;

-- 4. Rider orders a ride. The suggested fare is flat; the offer must be at least 70% of it.
create or replace function public.inride_request(p_destination_slug text, p_offer_minor bigint, p_request_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  suggested bigint;
  minimum bigint;
  pickup uuid;
  dest public.locations%rowtype;
  wallet public.wallets%rowtype;
  trip_id uuid;
  result jsonb;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null or p_offer_minor is null then raise exception 'Include an offer and a request ID'; end if;

  perform pg_advisory_xact_lock(hashtextextended(cid::text || p_request_id::text, 0));
  select er.result into result from public.economy_request_results er
  where er.character_id = cid and er.request_id = p_request_id and er.operation = 'inride_request';
  if found then return result; end if;

  select amount_minor into suggested from public.town_service_prices where service = 'inride_fare' and active;
  if suggested is null then raise exception 'InRide is unavailable'; end if;
  minimum := ceil(suggested * 0.7);
  if p_offer_minor < minimum then raise exception 'Offer at least %', minimum; end if;

  select current_location_id into pickup from public.characters where id = cid;
  if pickup is null or not exists (select 1 from public.locations where id = pickup and is_active) then
    raise exception 'Your driver cannot find you here';
  end if;
  select * into dest from public.locations where slug = p_destination_slug and is_active;
  if not found then raise exception 'That destination is not on the list'; end if;
  if dest.id = pickup then raise exception 'You are already at this destination'; end if;

  select * into wallet from public.wallets where character_id = cid and user_id = uid for update;
  if not found or wallet.balance < p_offer_minor then raise exception 'Insufficient cash'; end if;

  insert into public.inride_trips(user_id, character_id, request_id, pickup_location_id,
    destination_location_id, suggested_fare_minor, offer_minor)
  values (uid, cid, p_request_id, pickup, dest.id, suggested, p_offer_minor)
  returning id into trip_id;

  result := jsonb_build_object('tripId', trip_id, 'status', 'searching', 'suggested', suggested, 'offer', p_offer_minor);
  insert into public.economy_request_results(character_id, request_id, operation, result)
  values (cid, p_request_id, 'inride_request', result);
  return result;
end $$;

-- 5. Moves the caller's trips along. Safe to call often: it only changes trips that are due.
-- A driver accepts an offer at or above the suggested fare; otherwise counter-offers up to 15% above it.
create or replace function public.inride_sync() returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  t public.inride_trips%rowtype;
  counter bigint;
begin
  if uid is null or cid is null then return; end if;
  for t in
    select * from public.inride_trips
    where character_id = cid and user_id = uid
      and status in ('searching', 'counter_offer', 'driver_en_route', 'driver_arrived', 'riding')
    for update
  loop
    if t.status = 'searching' and t.created_at <= now() - interval '10 seconds' then
      if t.offer_minor >= t.suggested_fare_minor then
        if public._inride_charge(t, t.offer_minor) then
          update public.inride_trips set status = 'driver_en_route', agreed_fare_minor = t.offer_minor,
            agreed_at = now(), updated_at = now() where id = t.id;
        else
          update public.inride_trips set status = 'cancelled', cancelled_at = now(), updated_at = now() where id = t.id;
        end if;
      else
        counter := (round(t.suggested_fare_minor * (1 + 0.15 * random()) / 10) * 10)::bigint;
        update public.inride_trips set status = 'counter_offer', counter_minor = counter,
          responded_at = now(), updated_at = now() where id = t.id;
      end if;
    elsif t.status = 'counter_offer' and t.responded_at <= now() - interval '60 seconds' then
      update public.inride_trips set status = 'cancelled', cancelled_at = now(), updated_at = now() where id = t.id;
    elsif t.status = 'driver_en_route' and t.agreed_at <= now() - interval '30 seconds' then
      update public.inride_trips set status = 'driver_arrived', arrived_at = now(), updated_at = now() where id = t.id;
    elsif t.status = 'driver_arrived' and t.arrived_at <= now() - interval '20 seconds' then
      update public.inride_trips set status = 'riding', riding_at = now(), updated_at = now() where id = t.id;
    elsif t.status = 'riding' and t.riding_at <= now() - interval '3 minutes' then
      update public.inride_trips set status = 'completed', completed_at = now(), updated_at = now() where id = t.id;
    end if;
  end loop;
end $$;

-- 6. Rider answers the driver's counter-offer. Accepting charges the counter-offer; declining cancels.
create or replace function public.inride_respond(p_trip uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  t public.inride_trips%rowtype;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  select * into t from public.inride_trips where id = p_trip and character_id = cid and user_id = uid for update;
  if not found then raise exception 'Trip not found'; end if;
  if t.status <> 'counter_offer' then raise exception 'This offer is no longer waiting for an answer'; end if;

  if not coalesce(p_accept, false) then
    update public.inride_trips set status = 'cancelled', cancelled_at = now(), updated_at = now() where id = t.id;
    return jsonb_build_object('tripId', t.id, 'status', 'cancelled');
  end if;
  if not public._inride_charge(t, t.counter_minor) then
    raise exception 'Not enough in-game Naira for this fare (need %)', t.counter_minor;
  end if;
  update public.inride_trips set status = 'driver_en_route', agreed_fare_minor = t.counter_minor,
    agreed_at = now(), updated_at = now() where id = t.id;
  return jsonb_build_object('tripId', t.id, 'status', 'driver_en_route', 'fare', t.counter_minor);
end $$;

-- 7. Cancel a trip. Allowed until the driver has arrived; a fare already charged is refunded.
create or replace function public.inride_cancel(p_trip uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  t public.inride_trips%rowtype;
  refunded bigint := 0;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  select * into t from public.inride_trips where id = p_trip and character_id = cid and user_id = uid for update;
  if not found then raise exception 'Trip not found'; end if;
  if t.status not in ('searching', 'counter_offer', 'driver_en_route') then
    raise exception 'This ride can no longer be cancelled';
  end if;
  if t.status = 'driver_en_route' and t.agreed_fare_minor is not null then
    perform public._inride_refund(t, t.agreed_fare_minor);
    refunded := t.agreed_fare_minor;
  end if;
  update public.inride_trips set status = 'cancelled', cancelled_at = now(), updated_at = now() where id = t.id;
  return jsonb_build_object('tripId', t.id, 'status', 'cancelled', 'refunded', refunded);
end $$;

revoke all on function public._inride_charge(public.inride_trips, bigint) from public, anon, authenticated;
revoke all on function public._inride_refund(public.inride_trips, bigint) from public, anon, authenticated;
revoke all on function public.inride_request(text, bigint, uuid) from public, anon;
revoke all on function public.inride_sync() from public, anon;
revoke all on function public.inride_respond(uuid, boolean) from public, anon;
revoke all on function public.inride_cancel(uuid) from public, anon;
grant execute on function public.inride_request(text, bigint, uuid) to authenticated;
grant execute on function public.inride_sync() to authenticated;
grant execute on function public.inride_respond(uuid, boolean) to authenticated;
grant execute on function public.inride_cancel(uuid) to authenticated;
notify pgrst, 'reload schema';
