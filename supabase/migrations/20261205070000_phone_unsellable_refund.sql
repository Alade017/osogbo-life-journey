-- The phone is built in for every player, so it can no longer be sold.
-- Every phone already held is removed from stalls and bags and refunded at 30,000 to its owner's wallet.
do $$
declare
  phone_id uuid;
  refund_each constant bigint := 30000;
  r record;
  w public.wallets%rowtype;
  total_refunded bigint := 0;
begin
  select id into phone_id from public.inventory_items where slug = 'phone';
  if phone_id is null then raise exception 'Phone item not found'; end if;

  update public.inventory_items set sellable = false where id = phone_id;

  -- Phones listed in player stalls.
  for r in
    select ps.user_id, ps.character_id, sum(si.quantity)::bigint as qty
    from public.stall_items si
    join public.player_stalls ps on ps.id = si.stall_id
    where si.item_id = phone_id and si.quantity > 0
    group by ps.user_id, ps.character_id
  loop
    select * into w from public.wallets where character_id = r.character_id and user_id = r.user_id for update;
    if not found then raise exception 'Wallet not found for stall owner %', r.character_id; end if;
    update public.wallets set balance = balance + r.qty * refund_each where id = w.id;
    insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description,
      transaction_type, account, source, destination, balance_after, metadata)
    values (r.user_id, w.id, r.character_id, r.qty * refund_each, 'income', 'phone_refund',
      'Phone refund: ' || r.qty || ' phone(s) from your stall', 'refund', 'cash', 'phone_refund', 'cash',
      w.balance + r.qty * refund_each, jsonb_build_object('phones', r.qty));
    total_refunded := total_refunded + r.qty * refund_each;
  end loop;
  delete from public.stall_items si using public.player_stalls ps
    where ps.id = si.stall_id and si.item_id = phone_id;

  -- Phones held in player bags.
  for r in
    select pi.user_id, pi.character_id, sum(pi.quantity)::bigint as qty
    from public.player_inventory pi
    where pi.item_id = phone_id and pi.quantity > 0
    group by pi.user_id, pi.character_id
  loop
    select * into w from public.wallets where character_id = r.character_id and user_id = r.user_id for update;
    if not found then raise exception 'Wallet not found for bag owner %', r.character_id; end if;
    update public.wallets set balance = balance + r.qty * refund_each where id = w.id;
    insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description,
      transaction_type, account, source, destination, balance_after, metadata)
    values (r.user_id, w.id, r.character_id, r.qty * refund_each, 'income', 'phone_refund',
      'Phone refund: ' || r.qty || ' phone(s) from your bag', 'refund', 'cash', 'phone_refund', 'cash',
      w.balance + r.qty * refund_each, jsonb_build_object('phones', r.qty));
    total_refunded := total_refunded + r.qty * refund_each;
  end loop;
  delete from public.player_inventory where item_id = phone_id;

  delete from public.player_market_stock where item_id = phone_id;
  raise notice 'Phone refund total: %', total_refunded;
end $$;
