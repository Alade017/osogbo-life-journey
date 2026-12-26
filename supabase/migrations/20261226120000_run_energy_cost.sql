-- Running costs energy: 1 energy per full 30 seconds of running, server-authoritative.
-- The client reports how many seconds it ran; the server counts whole 30-second blocks,
-- caps a single request at 5 minutes, and clamps energy to 0..100.
begin;

create or replace function public.run_energy_cost(p_seconds numeric, p_request_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cid uuid := public._my_character_id();
  player public.characters%rowtype;
  blocks integer;
  next_energy integer;
  out_result jsonb;
begin
  if uid is null or cid is null then raise exception 'No character'; end if;
  if p_request_id is null then raise exception 'Run request ID is required'; end if;
  if p_seconds is null or p_seconds < 0 then raise exception 'Run time must be zero or more'; end if;
  perform pg_advisory_xact_lock(hashtextextended(cid::text || p_request_id::text, 0));

  select er.result into out_result from public.economy_request_results er
    where er.character_id = cid and er.request_id = p_request_id and er.operation = 'run_energy_cost';
  if found then return out_result; end if;

  select * into player from public.characters where id = cid and user_id = uid for update;
  if not found then raise exception 'Character not found'; end if;

  blocks := least(10, floor(p_seconds / 30)::integer);
  next_energy := greatest(0, least(100, player.energy - blocks));

  update public.characters set energy = next_energy where id = cid;

  out_result := jsonb_build_object(
    'energy', next_energy,
    'energy_spent', player.energy - next_energy,
    'seconds_counted', blocks * 30
  );
  insert into public.economy_request_results (character_id, request_id, operation, result)
    values (cid, p_request_id, 'run_energy_cost', out_result);
  return out_result;
end
$$;

revoke all on function public.run_energy_cost(numeric, uuid) from public, anon;
grant execute on function public.run_energy_cost(numeric, uuid) to authenticated;

commit;
