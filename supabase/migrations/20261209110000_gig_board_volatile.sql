-- gig_board is marked STABLE, but it calls gig_expire_due(), which UPDATEs expired postings.
-- Postgres refuses writes inside a read-only function, so every board read failed with
-- "cannot execute UPDATE in a read-only transaction" and the player saw INTERNAL_ERROR.
-- Marking the board VOLATILE lets it expire postings as it reads them. The body is unchanged.
alter function public.gig_board(uuid) volatile;
