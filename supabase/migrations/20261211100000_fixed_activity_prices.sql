-- Activities have one fixed price instead of a random range.
-- Each new amount is the midpoint of the old range, so the average payout does not change.
-- The server rolls money between min and max, so min = max makes the price fixed.
update public.map_landmark_actions
set definition = jsonb_set(definition, '{money_minor}', '{"min": -350, "max": -350}'::jsonb)
where landmark_id = 'east-transit-terminal' and id = 'east-transit-terminal-porter';

update public.map_landmark_actions
set definition = jsonb_set(definition, '{money_minor}', '{"min": -300, "max": -300}'::jsonb)
where landmark_id = 'eastside-produce-coop' and id = 'eastside-produce-coop-sort';
