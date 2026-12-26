-- Fridge reminder: a player with a live home and no fridge placed in it gets a
-- "Buy a fridge" notification, at most once every 24 hours.
create or replace function public._send_fridge_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  sent integer := 0;
  r record;
begin
  for r in
    select h.player_id as user_id, c.id as character_id
    from public.player_houses h
    join public.characters c on c.user_id = h.player_id
    where h.status in ('active', 'overdue')
      and not exists (
        select 1 from public.house_placements hp
        where hp.player_house_id = h.id and hp.item_id = 'fridge'
      )
      and not exists (
        select 1 from public.notifications n
        where n.character_id = c.id
          and n.kind = 'fridge_reminder'
          and n.created_at > now() - interval '24 hours'
      )
  loop
    insert into public.notifications(user_id, character_id, title, body, kind)
    values (r.user_id, r.character_id, 'Buy a fridge',
      'Fresh food needs a fridge at home. Buy one from the shop to keep your food fresh.',
      'fridge_reminder');
    sent := sent + 1;
  end loop;
  return sent;
end;
$$;

revoke all on function public._send_fridge_reminders() from public, anon, authenticated;

select cron.schedule('fridge-reminders', '0 * * * *', $$select public._send_fridge_reminders()$$);
