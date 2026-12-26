-- Gig and food-courier helpers take a player id as an argument and run with the
-- owner's rights. They never check the caller, so anonymous or signed-in clients
-- could act on any player's gigs or deliveries. The gig API calls them through the
-- service role after it verifies the player's bearer token, so only that path needs
-- execute permission.

revoke execute on function public.gig_post(uuid, uuid, text, text, bigint, bigint) from public, anon, authenticated;
revoke execute on function public.gig_apply(uuid, uuid, uuid, bigint) from public, anon, authenticated;
revoke execute on function public.gig_accept(uuid, uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.gig_cancel(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.gig_confirm_complete(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public._expire_unanswered_food_couriers(uuid, uuid) from public, anon, authenticated;

grant execute on function public.gig_post(uuid, uuid, text, text, bigint, bigint) to service_role;
grant execute on function public.gig_apply(uuid, uuid, uuid, bigint) to service_role;
grant execute on function public.gig_accept(uuid, uuid, uuid, uuid) to service_role;
grant execute on function public.gig_cancel(uuid, uuid, uuid) to service_role;
grant execute on function public.gig_confirm_complete(uuid, uuid, uuid) to service_role;
grant execute on function public._expire_unanswered_food_couriers(uuid, uuid) to service_role;
