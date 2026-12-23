-- Mission chains: ordered steps per chain, server-tracked progress, one claim per chain.
create table if not exists public.mission_chains (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null,
  sort_order integer not null,
  reward_money bigint not null default 0 check (reward_money >= 0),
  reward_xp integer not null default 0 check (reward_xp >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.mission_steps (
  id uuid primary key default gen_random_uuid(),
  chain_id uuid not null references public.mission_chains(id) on delete cascade,
  position smallint not null check (position > 0),
  title text not null,
  metric text not null check (metric in (
    'distinct_locations','jobs_started','jobs_completed',
    'income_earned','training_completed','character_level')),
  target bigint not null check (target > 0),
  unique (chain_id, position)
);

create table if not exists public.character_mission_steps (
  character_id uuid not null references public.characters(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  step_id uuid not null references public.mission_steps(id) on delete cascade,
  progress bigint not null default 0 check (progress >= 0),
  completed_at timestamptz,
  primary key (character_id, step_id)
);
create index if not exists character_mission_steps_step_id_idx
  on public.character_mission_steps(step_id);

create table if not exists public.character_mission_claims (
  character_id uuid not null references public.characters(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  chain_id uuid not null references public.mission_chains(id) on delete cascade,
  reward_money bigint not null default 0,
  reward_xp integer not null default 0,
  claimed_at timestamptz not null default now(),
  primary key (character_id, chain_id)
);
create index if not exists character_mission_claims_chain_id_idx
  on public.character_mission_claims(chain_id);
create index if not exists character_mission_claims_user_id_idx
  on public.character_mission_claims(user_id);
create index if not exists character_mission_steps_user_id_idx
  on public.character_mission_steps(user_id);

alter table public.mission_chains enable row level security;
alter table public.mission_steps enable row level security;
alter table public.character_mission_steps enable row level security;
alter table public.character_mission_claims enable row level security;

revoke all on public.mission_chains, public.mission_steps,
  public.character_mission_steps, public.character_mission_claims from anon, authenticated;
grant select on public.mission_chains, public.mission_steps to authenticated;
grant select on public.character_mission_steps, public.character_mission_claims to authenticated;

create policy mission_chains_read on public.mission_chains
  for select to authenticated using (active);
create policy mission_steps_read on public.mission_steps
  for select to authenticated using (
    exists (select 1 from public.mission_chains c where c.id = chain_id and c.active));
create policy character_mission_steps_own on public.character_mission_steps
  for select to authenticated using (user_id = (select auth.uid()));
create policy character_mission_claims_own on public.character_mission_claims
  for select to authenticated using (user_id = (select auth.uid()));

-- Advance progress for the player's chains. A step counts only after the step before it is complete.
create or replace function public._recalc_mission_chains(p_char uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  r record;
  v bigint;
  owner uuid;
  prev_chain uuid := null;
  gate boolean := true;
  old_done timestamptz;
begin
  select user_id into owner from public.characters where id = p_char;
  if owner is null then return; end if;

  for r in
    select s.id, s.chain_id, s.metric, s.target, c.title as chain_title
    from public.mission_steps s
    join public.mission_chains c on c.id = s.chain_id
    where c.active
    order by c.sort_order, s.position
  loop
    if r.chain_id is distinct from prev_chain then
      prev_chain := r.chain_id;
      gate := true;
    end if;
    if not gate then continue; end if;

    v := case r.metric
      when 'distinct_locations' then (select count(distinct location_id) from public.location_visits where character_id = p_char)
      when 'jobs_started' then (select count(*) from public.character_jobs where character_id = p_char)
      when 'jobs_completed' then (select coalesce(sum(times_performed),0) from public.character_jobs where character_id = p_char)
      when 'income_earned' then (select coalesce(sum(amount),0) from public.transactions where character_id = p_char and category in ('job','career_shift') and kind = 'income' and amount > 0)
      when 'training_completed' then (select count(*) from public.player_courses where character_id = p_char)
      when 'character_level' then (select level from public.characters where id = p_char)
      else 0 end;

    select completed_at into old_done from public.character_mission_steps
      where character_id = p_char and step_id = r.id;

    insert into public.character_mission_steps(character_id, user_id, step_id, progress, completed_at)
    values (p_char, owner, r.id, least(v, r.target), case when v >= r.target then now() end)
    on conflict (character_id, step_id) do update
      set progress = greatest(public.character_mission_steps.progress, excluded.progress),
          completed_at = coalesce(public.character_mission_steps.completed_at, excluded.completed_at);

    if old_done is null and v >= r.target then
      perform public._notify(p_char, 'Mission step complete: ' || r.chain_title,
        'Open Missions to see your next step.', 'mission');
    end if;

    gate := v >= r.target;
  end loop;
end $$;

revoke all on function public._recalc_mission_chains(uuid) from public, anon, authenticated;

-- Read model for the Missions screen and the home goal row.
create or replace function public.mission_chain_overview() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  result jsonb;
begin
  if uid is null or cid is null then
    raise exception 'Sign in and create a character first';
  end if;
  perform public._recalc_mission_chains(cid);

  select coalesce(jsonb_agg(x.chain order by x.sort_order), '[]'::jsonb) into result
  from (
    select c.sort_order, jsonb_build_object(
      'id', c.id,
      'slug', c.slug,
      'title', c.title,
      'description', c.description,
      'rewardMoney', c.reward_money,
      'rewardXp', c.reward_xp,
      'claimed', cl.chain_id is not null,
      'steps', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', s.id,
          'position', s.position,
          'title', s.title,
          'metric', s.metric,
          'target', s.target,
          'progress', coalesce(p.progress, 0),
          'completed', p.completed_at is not null
        ) order by s.position), '[]'::jsonb)
        from public.mission_steps s
        left join public.character_mission_steps p
          on p.step_id = s.id and p.character_id = cid
        where s.chain_id = c.id)
    ) as chain
    from public.mission_chains c
    left join public.character_mission_claims cl
      on cl.chain_id = c.id and cl.character_id = cid
    where c.active
  ) x;

  return result;
end $$;

revoke execute on function public.mission_chain_overview() from public, anon;
grant execute on function public.mission_chain_overview() to authenticated;

-- Claim a finished chain once. Same locking order and payout helpers as claim_mission.
create or replace function public.claim_mission_chain(p_chain_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  c public.mission_chains%rowtype;
  total integer;
  done integer;
begin
  if uid is null or cid is null then
    raise exception 'Sign in and create a character first';
  end if;

  perform 1 from public.characters where id = cid and user_id = uid for update;
  if not found then raise exception 'Sign in and create a character first'; end if;
  perform public._recalc_mission_chains(cid);

  select * into c from public.mission_chains where id = p_chain_id and active;
  if not found then raise exception 'Mission not found'; end if;
  if exists (select 1 from public.character_mission_claims
             where character_id = cid and chain_id = c.id) then
    raise exception 'Mission reward already claimed';
  end if;

  select count(*), count(p.completed_at) into total, done
  from public.mission_steps s
  left join public.character_mission_steps p
    on p.step_id = s.id and p.character_id = cid
  where s.chain_id = c.id;
  if total = 0 or done < total then
    raise exception 'Mission not ready to claim';
  end if;

  insert into public.character_mission_claims(character_id, user_id, chain_id, reward_money, reward_xp)
  values (cid, uid, c.id, c.reward_money, c.reward_xp);

  if c.reward_money > 0 then
    perform public._credit(cid, c.reward_money, 'mission_reward', 'Mission reward: ' || c.title);
  end if;
  if c.reward_xp > 0 then
    perform public._grant_xp(cid, c.reward_xp);
  end if;

  return jsonb_build_object('money', c.reward_money, 'xp', c.reward_xp);
end $$;

revoke execute on function public.claim_mission_chain(uuid) from public, anon;
grant execute on function public.claim_mission_chain(uuid) to authenticated;

-- Starter chains. Reward amounts are placeholders to confirm before release.
insert into public.mission_chains (slug, title, description, sort_order, reward_money, reward_xp) values
  ('settling-in', 'Settling In', 'Get to know Osogbo and find your footing.', 1, 5000, 20),
  ('earning-your-keep', 'Earning Your Keep', 'Build a steady income from honest work.', 2, 15000, 40),
  ('scholar', 'Scholar', 'Learn a skill and grow your character.', 3, 10000, 50)
on conflict (slug) do nothing;

insert into public.mission_steps (chain_id, position, title, metric, target)
select c.id, s.position, s.title, s.metric, s.target
from public.mission_chains c
join (values
  ('settling-in', 1, 'Visit 3 different places', 'distinct_locations', 3),
  ('settling-in', 2, 'Get your first job', 'jobs_started', 1),
  ('earning-your-keep', 1, 'Complete 3 jobs', 'jobs_completed', 3),
  ('earning-your-keep', 2, 'Earn ₦10,000 from work', 'income_earned', 10000),
  ('scholar', 1, 'Complete your first training', 'training_completed', 1),
  ('scholar', 2, 'Reach level 2', 'character_level', 2)
) as s(slug, position, title, metric, target) on s.slug = c.slug
on conflict (chain_id, position) do nothing;
