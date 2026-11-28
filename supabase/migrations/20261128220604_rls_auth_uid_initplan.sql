-- Row-level security policies that call auth.uid() directly are re-evaluated for
-- every row. Wrapping the call in a scalar subquery lets Postgres evaluate it once
-- per statement. The meaning of each policy is unchanged.

alter policy "own Adire jobs" on public.adire_craft_jobs
  using ((select auth.uid()) = user_id);

alter policy "Players read matches they were in" on public.matches
  using ((select auth.uid()) = any (player_ids));

alter policy "own personal service receipts" on public.neighborhood_service_receipts
  using ((select auth.uid()) = user_id);

alter policy "player_drawer_read_own" on public.player_drawer
  using ((select auth.uid()) = player_id);
