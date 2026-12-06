-- Rename the fixed-term savings product labels without changing stable product slugs.
-- Existing investment rows reference product IDs and retain their snapshotted principal,
-- yield and maturity; only the display metadata changes.
update public.fixed_investment_products
set name = case slug
  when 'susu-7-day' then '7-day Fixed Vault'
  when 'susu-14-day' then '14-day Fixed Vault'
  when 'susu-30-day' then '30-day Fixed Vault'
  else name
end,
description = case slug
  when 'susu-7-day' then 'A 7-day fixed-term in-game savings vault.'
  when 'susu-14-day' then 'A 14-day fixed-term in-game savings vault.'
  when 'susu-30-day' then 'A 30-day fixed-term in-game savings vault.'
  else description
end
where slug in ('susu-7-day', 'susu-14-day', 'susu-30-day');
