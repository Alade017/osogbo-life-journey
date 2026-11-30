-- The home screen must only treat a regular home as the player's home.
-- Market stalls (housing_kind = 'stall') are rentals too, but they are not homes,
-- so they must not drive the Enter home / Go outside controls or home-only checks.
create or replace function public.housing_current_home(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare cid uuid; result jsonb;
begin
  select id into cid from public.characters where user_id = p_user_id;
  if cid is null then raise exception 'NO_CHARACTER'; end if;
  perform public._advance_property_rent_cycles();
  select jsonb_build_object(
    'propertyId',listing.id,'playerPropertyId',tenancy.id,
    'houseTypeId',house.id,'name',listing.name,'assetKey',house.asset_key,
    'imageUrl',listing.image_url,'district',coalesce(listing.metadata->>'district','Residential District'),
    'locationName',coalesce(listing.metadata->>'district',location.name),
    'bedrooms',house.bedrooms,'features',coalesce(listing.metadata->'features','[]'::jsonb),
    'tenure',tenancy.tenure,
    'status',case when tenancy.tenure = 'owned' then 'owned' else cycle.status end,
    'weeklyRentMinor',case when tenancy.tenure = 'owned' then 0 else house.weekly_rent_minor end,
    'dueAt',case when tenancy.tenure = 'owned' then null else cycle.due_at end,
    'graceEndsAt',cycle.grace_ends_at,'rescueEndsAt',cycle.rescue_ends_at,
    'accessoryBand',coalesce(accessories.band,'basic')) into result
  from public.player_properties tenancy
  join public.game_properties listing on listing.id = tenancy.property_id
  join public.house_types house on house.id = listing.house_type_id
  join public.locations location on location.id = listing.location_id
  left join lateral (select status,due_at,grace_ends_at,rescue_ends_at
    from public.property_rent_cycles where player_property_id = tenancy.id
      and status in ('current','due','grace','rescue') order by due_at desc limit 1) cycle on true
  left join public.player_home_accessory_sets accessories on accessories.player_property_id = tenancy.id
  where tenancy.character_id = cid and tenancy.is_active and tenancy.housing_kind = 'home'
  order by tenancy.is_home desc,tenancy.acquired_at desc limit 1;
  return coalesce(result,'null'::jsonb);
end $function$;
