-- Saving the stall no longer updated the passive income state, so the income card read the stall as closed
-- and could not claim. Each save now settles income earned while the stall was open, then records the new
-- stall and open state. Existing rows that drifted from the saved stall are corrected here.

create or replace function public.save_player_stall(p_name text, p_goods text, p_is_open boolean)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  cid uuid;
  stamp timestamptz;
  v_stall_id uuid;
  category_id text := public._stall_category_id(p_goods);
  category_label text;
  clean_name text := btrim(coalesce(p_name, ''));
  should_open boolean := coalesce(p_is_open, false);
begin
  if uid is null or not exists (
    select 1 from auth.users account where account.id = uid and not coalesce(account.is_anonymous, false)
  ) then raise exception 'REGISTERED_ACCOUNT_REQUIRED'; end if;
  if length(clean_name) not between 2 and 64 then
    raise exception 'Use a stall name of 2 to 64 characters';
  end if;
  select character.id into cid from public.characters character where character.user_id = uid for update;
  if cid is null then raise exception 'Create a character first'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('stall-sales:' || uid::text, 0));
  stamp := clock_timestamp();
  if not public._market_stall_active(cid, stamp) then raise exception 'Rent a current stall before saving'; end if;
  if should_open and public._stall_closed_hour(stamp) then
    raise exception 'The stall opens again at 07:00';
  end if;
  select label into category_label from public.stall_categories where id = category_id;

  select s.id into v_stall_id from public.player_stalls s where s.user_id = uid;
  if v_stall_id is not null then perform public._settle_stall_sales(v_stall_id); end if;

  -- Passive income: settle what the stall earned while it was open, then switch its open state.
  insert into public.stall_income_state (user_id, settled_at) values (uid, stamp) on conflict (user_id) do nothing;
  perform 1 from public.stall_income_state where user_id = uid for update;
  stamp := greatest(stamp, (select settled_at from public.stall_income_state where user_id = uid));
  perform public._settle_stall_income(uid, stamp);

  insert into public.player_stalls (user_id, character_id, name, goods, is_open, stall_category, updated_at)
    values (uid, cid, clean_name, category_label, should_open, category_id, stamp)
  on conflict (user_id) do update set
    character_id = excluded.character_id,
    name = excluded.name,
    goods = excluded.goods,
    is_open = excluded.is_open,
    stall_category = excluded.stall_category,
    updated_at = excluded.updated_at
  returning id into v_stall_id;

  update public.stall_income_state
     set stall_id = v_stall_id, is_open = should_open, settled_at = stamp
   where user_id = uid;
  return jsonb_build_object('ok', true, 'isOpen', should_open, 'category', category_id);
end
$function$;

update public.stall_income_state s
   set is_open = p.is_open, settled_at = now()
  from public.player_stalls p
 where p.user_id = s.user_id and s.stall_id = p.id and s.is_open is distinct from p.is_open;
