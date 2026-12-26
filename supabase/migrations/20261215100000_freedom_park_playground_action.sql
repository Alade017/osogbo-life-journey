-- Freedom Park is a playground, not a football pitch. Replace the park's
-- football action with a playground action. The mechanics (time cost, mood,
-- hours, cooldown) stay the same. Receipts for the old action id move with it.

update public.map_landmark_actions
set id = 'freedom-park-play',
    definition = definition || jsonb_build_object(
      'id', 'freedom-park-play',
      'label', 'Play at the playground',
      'description', 'Have fun on the swings, slides and play equipment.'
    )
where landmark_id = 'freedom-park'
  and id = 'freedom-park-football';

update public.map_place_action_receipts
set action_id = 'freedom-park-play'
where landmark_id = 'freedom-park'
  and action_id = 'freedom-park-football';

-- Guard
do $$
begin
  if not exists (select 1 from public.map_landmark_actions
                 where landmark_id = 'freedom-park' and id = 'freedom-park-play' and is_active)
     or exists (select 1 from public.map_landmark_actions
                where landmark_id = 'freedom-park' and id = 'freedom-park-football')
     or exists (select 1 from public.map_place_action_receipts
                where landmark_id = 'freedom-park' and action_id = 'freedom-park-football')
  then
    raise exception 'Freedom Park playground action migration guard failed';
  end if;
end
$$;
