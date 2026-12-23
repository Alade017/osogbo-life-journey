-- Character documents: issued at an office in the game for a cash fee.
-- The degree document comes later, with the university course.

create table if not exists public.document_types (
  slug text primary key,
  title text not null,
  office_slug text not null references public.locations(slug),
  fee bigint not null check (fee >= 0),
  sort_order integer not null
);
insert into public.document_types (slug, title, office_slug, fee, sort_order) values
  ('cac-certificate', 'CAC certificate', 'civic-court', 10000, 1),
  ('c-of-o', 'C of O', 'civic-court', 50000, 2),
  ('marriage-certificate', 'Marriage certificate', 'civic-court', 5000, 3),
  ('nin-slip', 'NIN slip', 'post-office', 2000, 4),
  ('nigerian-passport', 'Nigerian passport', 'post-office', 25000, 5),
  ('drivers-licence', 'Driver''s licence', 'government-area', 15000, 6)
on conflict (slug) do nothing;
alter table public.document_types enable row level security;
revoke all on public.document_types from public, anon, authenticated;

create table if not exists public.character_documents (
  character_id uuid not null references public.characters(id) on delete cascade,
  document_slug text not null references public.document_types(slug),
  issued_at timestamptz not null default now(),
  primary key (character_id, document_slug)
);
alter table public.character_documents enable row level security;
revoke all on public.character_documents from public, anon, authenticated;

create or replace function public.document_overview()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid := public._my_character_id();
begin
  if auth.uid() is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'slug', dt.slug,
      'title', dt.title,
      'office', loc.name,
      'office_slug', dt.office_slug,
      'fee', dt.fee,
      'issued', cd.issued_at is not null,
      'issued_at', cd.issued_at
    ) order by dt.sort_order)
    from public.document_types dt
    join public.locations loc on loc.slug = dt.office_slug
    left join public.character_documents cd
      on cd.document_slug = dt.slug and cd.character_id = cid
  ), '[]'::jsonb);
end;
$$;

create or replace function public.issue_document(p_slug text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  dt public.document_types%rowtype;
  here text;
  w public.wallets%rowtype;
  cash_after bigint;
  clock jsonb;
begin
  if uid is null or cid is null then raise exception 'Sign in and create a character first'; end if;
  select * into dt from public.document_types where slug = p_slug;
  if not found then raise exception 'Unknown document'; end if;

  if exists (select 1 from public.character_documents where character_id = cid and document_slug = p_slug) then
    return jsonb_build_object('ok', false, 'error', 'You already have this document');
  end if;

  select loc.slug into here
    from public.characters ch join public.locations loc on loc.id = ch.current_location_id
    where ch.id = cid;
  if here is distinct from dt.office_slug then
    return jsonb_build_object('ok', false, 'error', 'Visit the office to get this document');
  end if;

  select * into w from public.wallets where character_id = cid and user_id = uid for update;
  if not found then raise exception 'Wallet not found'; end if;
  if w.balance < dt.fee then
    return jsonb_build_object('ok', false, 'error', 'Not enough cash for this fee');
  end if;

  cash_after := w.balance - dt.fee;
  update public.wallets set balance = cash_after where id = w.id;
  insert into public.transactions(user_id, wallet_id, character_id, amount, kind, category, description,
    transaction_type, account, source, destination, balance_after, metadata)
  values (uid, w.id, cid, dt.fee, 'expense', 'document_fee', 'Fee for ' || dt.title,
    'document_fee', 'cash', 'cash', 'office', cash_after,
    jsonb_build_object('document', dt.slug));
  insert into public.character_documents (character_id, document_slug) values (cid, dt.slug);
  clock := public._advance_character_game_time(cid, 3);
  return jsonb_build_object('ok', true, 'title', dt.title, 'fee', dt.fee, 'cash', cash_after, 'game_time', clock);
end;
$$;

revoke all on function public.document_overview() from public, anon;
revoke all on function public.issue_document(text) from public, anon;
grant execute on function public.document_overview() to authenticated;
grant execute on function public.issue_document(text) to authenticated;
