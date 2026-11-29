-- host_party_event is a player action that already rejects a null auth.uid().
-- Anonymous (unauthenticated) clients should not reach it at all, so revoke the
-- anon grant. Signed-in players keep execute through the authenticated role.

revoke execute on function public.host_party_event(uuid, text, timestamp with time zone, jsonb, uuid, text, text, timestamp with time zone) from public, anon;
grant execute on function public.host_party_event(uuid, text, timestamp with time zone, jsonb, uuid, text, text, timestamp with time zone) to authenticated, service_role;
