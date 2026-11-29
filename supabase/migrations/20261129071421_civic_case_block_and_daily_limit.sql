-- perform_location_activity lets a signed-in player file a court case naming any
-- other character. It checked only that the target exists, so a player who had
-- been blocked could still be named, and there was no limit on filings. Add a
-- block check in both directions and cap each claimant at three filings per day.
-- Everything else in the function is unchanged.

create or replace function public.perform_location_activity(
  p_location_id uuid,
  p_action text,
  p_request_id uuid,
  p_amount bigint default 0,
  p_target_character_id uuid default null,
  p_details text default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  cid uuid := public._my_character_id();
  place public.locations%rowtype;
  player public.characters%rowtype;
  cached jsonb;
  result jsonb;
  case_id uuid;
begin
  if auth.uid() is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request_id is null then raise exception 'A request id is required'; end if;
  select * into place from public.locations where id = p_location_id and is_active for share;
  if not found then raise exception 'This place is unavailable'; end if;
  if place.slug <> 'osogbo-high-court' or p_action <> 'file_complaint' then
    raise exception 'That activity is not available at this location';
  end if;
  select * into player from public.characters where id = cid for update;
  if player.current_location_id is distinct from place.id then raise exception 'Travel here before taking this action'; end if;

  insert into public.location_activity_requests(character_id, request_id)
    values (cid, p_request_id) on conflict do nothing;
  select response into cached from public.location_activity_requests
    where character_id = cid and request_id = p_request_id for update;
  if cached is not null then return cached; end if;
  if p_target_character_id is null or p_target_character_id = cid then raise exception 'Choose another player for this fictional case'; end if;
  if p_details is null or char_length(trim(p_details)) not between 20 and 500 then raise exception 'Write a summary between 20 and 500 characters'; end if;
  if not exists(select 1 from public.characters where id = p_target_character_id) then raise exception 'That player could not be found'; end if;
  if exists(
    select 1 from public.player_blocks b
    where (b.blocker_character_id = cid and b.blocked_character_id = p_target_character_id)
       or (b.blocker_character_id = p_target_character_id and b.blocked_character_id = cid)
  ) then raise exception 'That player is unavailable'; end if;
  if (select count(*) from public.city_civic_cases
      where claimant_character_id = cid and created_at > now() - interval '1 day') >= 3 then
    raise exception 'You have filed too many cases today';
  end if;

  insert into public.city_civic_cases(location_id,claimant_character_id,respondent_character_id,summary,filed_game_day)
    values (place.id,cid,p_target_character_id,trim(p_details),player.game_day) returning id into case_id;
  result := jsonb_build_object('action','file_complaint','case_id',case_id,'message','Your fictional in-game complaint was filed.');
  update public.location_activity_requests set response = result
    where character_id = cid and request_id = p_request_id;
  return result;
end
$function$;
