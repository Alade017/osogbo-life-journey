-- The stall income card reads get_stall_income and claim_stall_income, so the signed-in role needs execute again.
-- Revoked on 2026-11-29 when sales became the only income; restored here on purpose.
grant execute on function public.get_stall_income() to authenticated;
grant execute on function public.claim_stall_income(uuid) to authenticated;
notify pgrst, 'reload schema';
