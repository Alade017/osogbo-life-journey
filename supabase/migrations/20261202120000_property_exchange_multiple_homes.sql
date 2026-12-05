-- Player-to-player purchases may add a second or later owned home.
-- Keep one selected residence, and repair both players' selected-home state in the same transaction.

create or replace function public.buy_property_listing(p_listing_id uuid, p_request_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  buyer uuid;
  seller uuid;
  seller_user uuid;
  seller_had_active_home boolean := false;
  buyer_had_active_home boolean := false;
  replacement_home_id uuid;
  listing_row public.property_listings%rowtype;
  tenancy public.player_properties%rowtype;
  listing public.game_properties%rowtype;
  buyer_wallet public.wallets%rowtype;
  seller_wallet public.wallets%rowtype;
  house_ids uuid[];
  prior_operation text;
  prior jsonb;
  result jsonb;
begin
  if uid is null then raise exception 'REGISTERED_ACCOUNT_REQUIRED'; end if;
  if p_request_id is null then raise exception 'REQUEST_ID_REQUIRED'; end if;

  select character.id into buyer
    from public.characters character where character.user_id = uid;
  if buyer is null then raise exception 'NO_CHARACTER'; end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(buyer::text || p_request_id::text, 0)
  );
  select receipt.operation, receipt.result into prior_operation, prior
    from public.economy_request_results receipt
    where receipt.character_id = buyer and receipt.request_id = p_request_id;
  if found then
    if prior_operation <> 'property_buy_listing' then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
    return prior || jsonb_build_object('duplicate', true);
  end if;

  select * into listing_row
    from public.property_listings where id = p_listing_id for update;
  if not found or listing_row.status <> 'open' then raise exception 'LISTING_NOT_OPEN'; end if;
  if listing_row.seller_character_id = buyer then raise exception 'CANNOT_BUY_OWN_LISTING'; end if;

  select character.id, character.user_id into seller, seller_user
    from public.characters character where character.id = listing_row.seller_character_id;
  if seller is null then raise exception 'NO_CHARACTER'; end if;

  -- Lock both characters in a stable order to avoid cross-purchase deadlocks.
  perform 1 from public.characters character
    where character.id in (buyer, seller)
    order by character.id
    for update;

  select * into tenancy
    from public.player_properties
    where id = listing_row.player_property_id for update;
  if not found or not tenancy.is_active or tenancy.tenure <> 'owned' then
    raise exception 'NOT_FOR_SALE';
  end if;
  select * into listing from public.game_properties where id = tenancy.property_id;
  if listing.property_type = 'market_stall' then raise exception 'NOT_FOR_SALE'; end if;
  if exists (
    select 1 from public.property_rent_cycles cycle
    where cycle.player_property_id = tenancy.id and cycle.status in ('due', 'grace', 'rescue')
  ) then raise exception 'PAY_OVERDUE_RENT_FIRST'; end if;

  seller_had_active_home := tenancy.is_home;
  select exists (
    select 1 from public.player_properties owned
    where owned.character_id = buyer and owned.is_active and owned.is_home
  ) into buyer_had_active_home;

  select * into buyer_wallet from public.wallets where character_id = buyer for update;
  if not found then raise exception 'NO_WALLET'; end if;
  if buyer_wallet.balance < listing_row.asking_minor then raise exception 'INSUFFICIENT_FUNDS'; end if;
  select * into seller_wallet from public.wallets where character_id = seller for update;
  if not found then raise exception 'NO_WALLET'; end if;

  -- Move the property-specific interior and furniture with the property.
  select coalesce(array_agg(house.id), '{}') into house_ids
    from public.player_houses house
    where house.player_id = seller_user
      and house.house_type_id = listing.house_type_id
      and (
        house.player_property_id = tenancy.id
        or (
          tenancy.is_home
          and house.player_property_id is null
          and house.status in ('active', 'overdue')
        )
      );

  update public.player_houses
    set player_id = uid, player_property_id = tenancy.id
    where id = any(house_ids);

  -- Legacy current-home rows are rebuilt by _activate_property_home below.

  update public.property_rent_cycles
    set character_id = buyer where player_property_id = tenancy.id;

  update public.player_properties
    set character_id = buyer, user_id = uid, is_home = false, updated_at = now()
    where id = tenancy.id;

  -- If the seller sold their selected home, select another active residence or clear the legacy row.
  if seller_had_active_home then
    select owned.id into replacement_home_id
      from public.player_properties owned
      join public.game_properties kind on kind.id = owned.property_id
      where owned.character_id = seller and owned.is_active and kind.house_type_id is not null
      order by owned.acquired_at desc, owned.id desc
      limit 1;

    if replacement_home_id is not null then
      perform public._activate_property_home(replacement_home_id);
    else
      update public.player_houses
        set status = 'inactive'
        where player_id = seller_user and status in ('active', 'overdue');
      delete from public.player_homes where character_id = seller;
    end if;
  end if;

  -- A buyer with no selected residence gets this property; otherwise it remains an owned asset.
  if not buyer_had_active_home then
    perform public._activate_property_home(tenancy.id);
  else
    update public.player_houses set status = 'inactive' where id = any(house_ids);
  end if;

  update public.wallets
    set balance = balance - listing_row.asking_minor,
        total_expenses = total_expenses + listing_row.asking_minor,
        updated_at = now()
    where id = buyer_wallet.id returning * into buyer_wallet;
  update public.wallets
    set balance = balance + listing_row.asking_minor,
        total_income = total_income + listing_row.asking_minor,
        updated_at = now()
    where id = seller_wallet.id returning * into seller_wallet;

  insert into public.transactions(
    user_id, wallet_id, character_id, amount, kind, category, description,
    transaction_type, account, source, destination, balance_after, metadata
  )
  values (
    uid, buyer_wallet.id, buyer, listing_row.asking_minor, 'expense', 'property_purchase',
    'Bought ' || listing.name || ' from a player', 'purchase', 'cash', 'wallet', 'property',
    buyer_wallet.balance, jsonb_build_object('listing_id', listing_row.id, 'request_id', p_request_id)
  );
  insert into public.transactions(
    user_id, wallet_id, character_id, amount, kind, category, description,
    transaction_type, account, source, destination, balance_after, metadata
  )
  values (
    seller_user, seller_wallet.id, seller, listing_row.asking_minor, 'income', 'property_sale',
    'Sold ' || listing.name || ' to a player', 'income', 'cash', 'property', 'wallet',
    seller_wallet.balance, jsonb_build_object('listing_id', listing_row.id, 'request_id', p_request_id)
  );

  update public.property_listings
    set status = 'sold', buyer_character_id = buyer, sold_at = now()
    where id = listing_row.id;

  result := jsonb_build_object(
    'ok', true,
    'propertyName', listing.name,
    'amountMinor', listing_row.asking_minor,
    'balance', buyer_wallet.balance,
    'duplicate', false
  );
  insert into public.economy_request_results(character_id, request_id, operation, result)
    values (buyer, p_request_id, 'property_buy_listing', result);
  return result;
end;
$$;

revoke all on function public.buy_property_listing(uuid, uuid) from public, anon;
grant execute on function public.buy_property_listing(uuid, uuid) to authenticated;
notify pgrst, 'reload schema';
