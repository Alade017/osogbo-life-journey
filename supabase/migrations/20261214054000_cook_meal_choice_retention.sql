-- Cook and eat choices are only needed until their timer finishes and the meal is eaten.
-- Keep a short window for recovery, then delete rows older than 7 days (stale or finished).
create or replace function public._prune_cook_meal_choices()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.cook_meal_choices
  where created_at < now() - interval '7 days';
$$;

revoke all on function public._prune_cook_meal_choices() from public, anon, authenticated;

select cron.unschedule('cook-meal-choice-retention')
where exists (select 1 from cron.job where jobname = 'cook-meal-choice-retention');

select cron.schedule('cook-meal-choice-retention', '17 3 * * *', $$select public._prune_cook_meal_choices()$$);
