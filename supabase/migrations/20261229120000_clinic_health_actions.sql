-- Clinic visits: health and stress needs, and paid clinic actions.
-- Kept separate from personal_simulation_command so house needs are unchanged.
-- Prices and effects are defined here on the server; the client only displays them.

create table if not exists public.character_health (
  character_id uuid primary key references public.characters(id) on delete cascade,
  user_id uuid not null,
  health int not null default 50 check (health between 0 and 100),
  stress int not null default 50 check (stress between 0 and 100),
  updated_at timestamptz not null default now()
);

create table if not exists public.clinic_action_receipts (
  character_id uuid not null references public.characters(id) on delete cascade,
  request_id text not null check (length(request_id) between 1 and 120),
  action_id text not null,
  completed_at timestamptz not null default now(),
  primary key (character_id, request_id)
);

alter table public.character_health enable row level security;
alter table public.clinic_action_receipts enable row level security;

drop policy if exists "Owners read their health" on public.character_health;
create policy "Owners read their health" on public.character_health
  for select using (user_id = auth.uid());

-- Receipts are written only by clinic_visit_action; no client policies.

-- Debits a clinic payment from the character's cash wallet. Internal helper, not callable by clients.
create or replace function public._clinic_debit(p_cid uuid, p_uid uuid, p_amount bigint, p_label text)
returns void language plpgsql security definer set search_path=public as $$
declare w public.wallets%rowtype; after_balance bigint;
begin
  select * into w from public.wallets where character_id=p_cid and user_id=p_uid for update;
  if not found or w.balance < p_amount then raise exception 'Not enough cash for this visit'; end if;
  after_balance := w.balance - p_amount;
  update public.wallets set balance=after_balance, total_expenses=total_expenses+p_amount, updated_at=now() where id=w.id;
  insert into public.transactions(user_id,wallet_id,character_id,amount,kind,category,description,
    transaction_type,account,source,destination,balance_after,metadata)
  values(p_uid,w.id,p_cid,p_amount,'expense','health',p_label,'health','cash','wallet','clinic',after_balance,
    jsonb_build_object('source','clinic'));
end $$;

create or replace function public.clinic_visit_action(p_action text, p_request text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  c public.characters%rowtype;
  clinic_id constant uuid := 'd2e5b7f5-69ed-4f5c-a9cb-e05c39b441d2';
  price bigint; health_delta int := 0; stress_delta int := 0;
  h public.character_health%rowtype;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  if p_request is null or length(p_request) not between 1 and 120 then raise exception 'Invalid visit request'; end if;

  select * into c from public.characters where id=cid and user_id=uid for update;
  if not found then raise exception 'Character not found'; end if;
  if c.current_location_id is distinct from clinic_id then raise exception 'Visit the community clinic first'; end if;

  case p_action
    when 'full-checkup' then price:=15000; health_delta:=20; stress_delta:=-5;
    when 'blood-pressure' then price:=0; health_delta:=3;
    when 'rest-bed' then price:=0; health_delta:=5; stress_delta:=-15;
    when 'rest-observation' then price:=0; health_delta:=5; stress_delta:=-15;
    when 'sit-rest' then price:=0; stress_delta:=-5;
    when 'blood-test' then price:=8000; health_delta:=5;
    when 'pregnancy-check' then price:=6000; health_delta:=8;
    when 'book-scan' then price:=20000; health_delta:=4;
    else raise exception 'This clinic action is not available yet';
  end case;

  -- A retried request returns the current values without charging or changing needs again.
  if exists(select 1 from public.clinic_action_receipts where character_id=cid and request_id=p_request) then
    if not exists(select 1 from public.clinic_action_receipts where character_id=cid and request_id=p_request and action_id=p_action) then
      raise exception 'Request belongs to a different visit';
    end if;
  else
    insert into public.clinic_action_receipts(character_id, request_id, action_id) values(cid, p_request, p_action);
    if price > 0 then perform public._clinic_debit(cid, uid, price, 'Clinic: ' || p_action); end if;
    insert into public.character_health(character_id, user_id) values(cid, uid) on conflict (character_id) do nothing;
    update public.character_health set
      health = greatest(0, least(100, health + health_delta)),
      stress = greatest(0, least(100, stress + stress_delta)),
      updated_at = now()
    where character_id = cid;
  end if;

  select * into h from public.character_health where character_id=cid;
  return jsonb_build_object('health', h.health, 'stress', h.stress);
end $$;

revoke all on function public._clinic_debit(uuid, uuid, bigint, text) from public, anon, authenticated;
revoke all on function public.clinic_visit_action(text, text) from public, anon;
grant execute on function public.clinic_visit_action(text, text) to authenticated;
