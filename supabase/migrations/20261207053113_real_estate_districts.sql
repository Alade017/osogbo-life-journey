-- The real estate page works with the district copies of each home:
-- 1. Listings carry their district, and the copies are offered (not only housing-<type>).
-- 2. The legacy mirror triggers recognise the copies, so home records stay in step.
-- 3. Renting or buying a home also chooses its district.

create or replace function public._remember_home_district(p_character_id uuid, p_property_id uuid)
returns void
language plpgsql security definer set search_path = 'public' as $$
declare
  district text;
begin
  select listing.metadata ->> 'home_district' into district
    from public.game_properties listing where listing.id = p_property_id;
  if district is null then return; end if;
  insert into public.character_home_districts (character_id, district_slug)
    values (p_character_id, district)
    on conflict (character_id) do update set district_slug = excluded.district_slug, chosen_at = now();
end $$;
revoke all on function public._remember_home_district(uuid, uuid) from public, anon, authenticated;

create or replace function public.housing_property_listings(p_user_id uuid)
returns jsonb
language plpgsql security definer set search_path = 'public' as $function$
declare cid uuid;
begin
  select id into cid from public.characters where user_id = p_user_id;
  if cid is null then raise exception 'NO_CHARACTER'; end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'propertyId', listing.id,
      'houseTypeId', house.id,
      'label', house.label,
      'description', house.description,
      'weeklyRentMinor', house.weekly_rent_minor,
      'depositWeeks', house.deposit_weeks,
      'priceMinor', house.weekly_rent_minor * (house.deposit_weeks + 1),
      'upfrontTotalMinor', house.weekly_rent_minor * (house.deposit_weeks + 1),
      'slotCount', jsonb_array_length(house.slots),
      'assetKey', house.asset_key,
      'starterAccessories', house.starter_accessories,
      'districtSlug', listing.metadata ->> 'home_district',
      'districtName', location.name,
      'isCurrentHome', exists (
        select 1 from public.player_properties mine
        where mine.character_id = cid and mine.property_id = listing.id and mine.is_active
      ),
      'available', not exists (
        select 1 from public.player_properties mine
        where mine.character_id = cid and mine.is_active
      )
    ) order by district.sort_order nulls last, house.sort_order), '[]'::jsonb)
    from public.game_properties listing
    join public.house_types house on house.id = listing.house_type_id and house.is_active
    join public.locations location on location.id = listing.location_id
    left join public.home_districts district on district.location_id = listing.location_id
    where listing.is_active
      and (listing.slug = 'housing-' || house.id or (listing.metadata ? 'home_district'))
  );
end $function$;

create or replace function public._mirror_housing_tenancy_to_room()
returns trigger
language plpgsql security definer set search_path = 'public' as $function$
declare v_house_type_id text;
begin
  if not new.is_active or new.tenure <> 'rented' then return new; end if;
  select listing.house_type_id into v_house_type_id
    from public.game_properties listing
    where listing.id = new.property_id
      and (listing.slug = 'housing-' || listing.house_type_id or (listing.metadata ? 'home_district'));
  if v_house_type_id is null then return new; end if;
  insert into public.player_houses(player_id, house_type_id, rented_at, next_rent_due_at, status)
    select new.user_id, v_house_type_id, now(),
      coalesce(new.lease_ends_at, now() + interval '7 days'), 'active'
    where not exists (
      select 1 from public.player_houses existing
      where existing.player_id = new.user_id and existing.status in ('active', 'overdue')
    );
  insert into public.player_homes(user_id, character_id, house_type_id, moved_in_at, next_rent_at)
    values(new.user_id, new.character_id, v_house_type_id, now(),
      coalesce(new.lease_ends_at, now() + interval '7 days'))
    on conflict (character_id) do nothing;
  return new;
end $function$;

create or replace function public._end_housing_tenancy_with_room()
returns trigger
language plpgsql security definer set search_path = 'public' as $function$
begin
  if new.status = 'ended' and old.status in ('active', 'overdue') then
    update public.player_properties tenancy
      set is_active = false, updated_at = now()
      from public.game_properties listing
      where tenancy.user_id = new.player_id and tenancy.is_active
        and tenancy.property_id = listing.id
        and listing.house_type_id = new.house_type_id
        and (listing.slug = 'housing-' || new.house_type_id or (listing.metadata ? 'home_district'));
  end if;
  return new;
end $function$;

create or replace function public.acquire_game_property(p_property_id uuid, p_tenure text)
returns jsonb
language plpgsql security definer set search_path = 'public' as $function$
declare
  cid uuid := public._my_character_id();
  result jsonb;
begin
  if cid is not null and p_tenure in ('owned', 'rented') then
    perform 1 from public.characters where id = cid for update;
    perform public._end_rented_home_with_refund(cid, auth.uid(), p_property_id);
  end if;
  result := public._acquire_game_property_before_switch(p_property_id, p_tenure);
  if cid is not null and p_tenure in ('owned', 'rented') then
    perform public._remember_home_district(cid, p_property_id);
  end if;
  return result;
end $function$;

create or replace function public.housing_rent_property(p_user_id uuid, p_property_id uuid, p_request_id uuid)
returns jsonb
language plpgsql security definer set search_path = 'public' as $function$
declare
  cid uuid;
  result jsonb;
begin
  if p_request_id is null or p_property_id is null then
    return public._housing_rent_property_original(p_user_id, p_property_id, p_request_id);
  end if;
  select id into cid from public.characters where user_id = p_user_id;
  if cid is null then raise exception 'NO_CHARACTER'; end if;
  -- Same lock as the original, so a retry cannot refund twice.
  perform pg_advisory_xact_lock(hashtextextended(cid::text || p_request_id::text, 0));
  if not exists (
    select 1 from public.economy_request_results
    where character_id = cid and request_id = p_request_id
  ) then
    perform public._end_rented_home_with_refund(cid, p_user_id, p_property_id);
  end if;
  result := public._housing_rent_property_original(p_user_id, p_property_id, p_request_id);
  perform public._remember_home_district(cid, p_property_id);
  return result;
end $function$;
