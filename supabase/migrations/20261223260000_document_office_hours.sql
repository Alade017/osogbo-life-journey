-- Offices issue documents on weekdays during opening hours (Lagos time).
alter table public.document_types
  add column if not exists open_hour smallint not null default 8 check (open_hour between 0 and 23),
  add column if not exists close_hour smallint not null default 17 check (close_hour between 1 and 24);

create or replace function public._office_open_now(p_open smallint, p_close smallint)
returns boolean
language sql
stable
set search_path = ''
as $$
  select extract(isodow from now() at time zone 'Africa/Lagos') between 1 and 5
    and extract(hour from now() at time zone 'Africa/Lagos') >= p_open
    and extract(hour from now() at time zone 'Africa/Lagos') < p_close;
$$;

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
      'issued_at', cd.issued_at,
      'open_now', public._office_open_now(dt.open_hour, dt.close_hour),
      'open_hour', dt.open_hour,
      'close_hour', dt.close_hour
    ) order by dt.sort_order)
    from public.document_types dt
    join public.locations loc on loc.slug = dt.office_slug
    left join public.character_documents cd on cd.document_slug = dt.slug and cd.character_id = cid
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

  if not public._office_open_now(dt.open_hour, dt.close_hour) then
    return jsonb_build_object('ok', false, 'error',
      'This office is closed. It is open Monday to Friday, ' || dt.open_hour || ':00 to ' || dt.close_hour || ':00 (Lagos time)');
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
    'document_fee', 'cash', 'cash', 'office', cash_after, jsonb_build_object('document', dt.slug));
  insert into public.character_documents (character_id, document_slug) values (cid, dt.slug);
  clock := public._advance_character_game_time(cid, 3);
  return jsonb_build_object('ok', true, 'title', dt.title, 'fee', dt.fee, 'cash', cash_after, 'game_time', clock);
end;
$$;

revoke all on function public._office_open_now(smallint, smallint) from public, anon, authenticated;
