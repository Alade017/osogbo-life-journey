-- Work reminder: when a player's current job is ready to work again (its cooldown has passed),
-- send one notification. A reminder is not repeated until the player works that job again.
create or replace function public._send_work_reminders()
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
    select cj.user_id, cj.character_id, j.name as job_name, cj.last_performed_at
    from public.character_jobs cj
    join public.jobs j on j.id = cj.job_id
    where cj.is_current
      and cj.last_performed_at is not null
      and cj.last_performed_at + make_interval(mins => j.cooldown_minutes) <= now()
      and not exists (
        select 1 from public.notifications n
        where n.character_id = cj.character_id
          and n.kind = 'work_reminder'
          and n.created_at >= cj.last_performed_at
      )
  loop
    insert into public.notifications(user_id, character_id, title, body, kind)
    values (r.user_id, r.character_id, 'Work reminder',
      r.job_name || ' is ready for your next shift.', 'work_reminder');
    sent := sent + 1;
  end loop;
  return sent;
end;
$$;

revoke all on function public._send_work_reminders() from public, anon, authenticated;

select cron.schedule('work-reminders', '*/5 * * * *', $$select public._send_work_reminders()$$);
