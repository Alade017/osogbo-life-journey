-- Manage stock shows only goods for the player's stall: depot goods for the stall's category,
-- plus anything the player has bought from any depot.
create or replace function public.my_stall_stock_scope()
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  stall_cat text;
  item_ids jsonb;
begin
  if uid is null or cid is null then raise exception 'CHARACTER_REQUIRED'; end if;

  select st.stall_category into stall_cat
    from public.player_stalls st
    where st.user_id = uid and st.character_id = cid
    limit 1;

  select coalesce(jsonb_agg(distinct x.item_id), '[]'::jsonb) into item_ids
  from (
    select g.item_id
      from public.stall_supplier_goods g
      join public.stall_suppliers s on s.id = g.supplier_id
     where s.is_active and s.stall_category = stall_cat
    union
    select o.item_id from public.stall_supply_orders o where o.character_id = cid
  ) x;

  return jsonb_build_object('category', stall_cat, 'itemIds', item_ids);
end
$function$;

revoke all on function public.my_stall_stock_scope() from public, anon;
grant execute on function public.my_stall_stock_scope() to authenticated;
