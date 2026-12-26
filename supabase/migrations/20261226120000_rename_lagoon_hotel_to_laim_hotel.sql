-- Rename the existing hotel landmark to match the approved Laim Hotel & Suites blueprint.
update public.locations
set name = 'Laim Hotel & Suites', updated_at = now()
where slug = 'lagoon-hotel'
  and name is distinct from 'Laim Hotel & Suites';
