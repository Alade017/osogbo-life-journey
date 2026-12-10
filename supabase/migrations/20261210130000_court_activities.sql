-- Osun High Court activities: six court-specific timed activities replace the four placeholder ones.
-- Money amounts are in naira; a positive amount is a cost.

update public.map_landmark_actions
set is_active = false
where landmark_id = 'civic-court'
  and id in ('court-ask-clerk', 'court-career-board', 'court-organize-files', 'court-review-guide');

insert into public.map_landmark_actions (landmark_id, id, definition, sort_order, is_active)
values
  ('civic-court', 'court-bring-case', jsonb_build_object(
    'id', 'court-bring-case', 'label', 'Bring a case', 'timed', true, 'verify', false,
    'open_hours', jsonb_build_object('start', 8, 'end', 17),
    'description', 'File a complaint at the public registry.',
    'money_minor', jsonb_build_object('min', 5000, 'max', 5000),
    'mood_effect', -2, 'requirement', 'Travel here first', 'time_cost_minutes', 20), 1, true),
  ('civic-court', 'court-sue-someone', jsonb_build_object(
    'id', 'court-sue-someone', 'label', 'Sue someone', 'timed', true, 'verify', false,
    'open_hours', jsonb_build_object('start', 8, 'end', 17),
    'description', 'File a suit against a named person.',
    'money_minor', jsonb_build_object('min', 10000, 'max', 10000),
    'mood_effect', -3, 'requirement', 'Travel here first', 'time_cost_minutes', 30), 2, true),
  ('civic-court', 'court-id-card', jsonb_build_object(
    'id', 'court-id-card', 'label', 'Collect your ID card', 'timed', true, 'verify', false,
    'open_hours', jsonb_build_object('start', 8, 'end', 17),
    'description', 'Pick up or renew your court identity card.',
    'money_minor', jsonb_build_object('min', 3000, 'max', 3000),
    'mood_effect', 0, 'requirement', 'Travel here first', 'time_cost_minutes', 15), 3, true),
  ('civic-court', 'court-certified-copy', jsonb_build_object(
    'id', 'court-certified-copy', 'label', 'Get a certified copy', 'timed', true, 'verify', false,
    'open_hours', jsonb_build_object('start', 8, 'end', 17),
    'description', 'Request a certified copy of a court record.',
    'money_minor', jsonb_build_object('min', 1000, 'max', 1000),
    'mood_effect', 0, 'requirement', 'Travel here first', 'time_cost_minutes', 15), 4, true),
  ('civic-court', 'court-case-status', jsonb_build_object(
    'id', 'court-case-status', 'label', 'Check case status', 'timed', true, 'verify', false,
    'open_hours', jsonb_build_object('start', 8, 'end', 17),
    'description', 'Look up where your case stands.',
    'money_minor', jsonb_build_object('min', 0, 'max', 0),
    'mood_effect', 0, 'requirement', 'Travel here first', 'time_cost_minutes', 10), 5, true),
  ('civic-court', 'court-courtroom-session', jsonb_build_object(
    'id', 'court-courtroom-session', 'label', 'Watch a courtroom session', 'timed', true, 'verify', false,
    'open_hours', jsonb_build_object('start', 8, 'end', 17),
    'description', 'Sit in on a public hearing.',
    'money_minor', jsonb_build_object('min', 0, 'max', 0),
    'mood_effect', 2, 'requirement', 'Travel here first', 'time_cost_minutes', 20), 6, true)
on conflict (landmark_id, id) do update
  set definition = excluded.definition, sort_order = excluded.sort_order, is_active = true;
