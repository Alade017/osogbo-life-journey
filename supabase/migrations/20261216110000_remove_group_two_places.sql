-- Remove eight places from the map. Landmarks are switched off and their
-- actions deactivated, and the locations are switched off. The rows stay
-- because travel history and receipts reference them.
-- Removed: Shrine Garden Park, Adire Makers' Yard, Ogo-Oluwa Sports Ground,
-- Oke-Fia Sports Ground, Oke-Baale Junction, Osogbo Grand Mosque,
-- Ogo-Oluwa Worship and Oke-Fia Community Church.

update public.map_landmarks
set is_available = false
where id in ('shrine-garden-park', 'adire-makers-yard', 'ogo-oluwa-sports-ground',
             'oke-fia-sports-ground', 'oke-baale-junction', 'ogo-oluwa-worship');

update public.map_landmark_actions
set is_active = false
where landmark_id in ('shrine-garden-park', 'adire-makers-yard', 'ogo-oluwa-sports-ground',
                      'oke-fia-sports-ground', 'oke-baale-junction', 'ogo-oluwa-worship');

-- One character is still at the Ogo-Oluwa worship place. Move them to the
-- Art and Craft Gallery, the nearest active place in the same district (garden-quarter).
update public.characters
set current_location_id = (select id from public.locations where slug = 'art-craft-gallery')
where current_location_id = (select id from public.locations where slug = 'ogo-oluwa');

update public.locations
set is_active = false
where slug in ('shrine-garden-park', 'adire-makers-yard', 'ogo-oluwa',
               'osogbo-grand-mosque', 'oke-fia-community-church');

do $$
begin
  if exists (select 1 from public.map_landmarks
             where id in ('shrine-garden-park', 'adire-makers-yard', 'ogo-oluwa-sports-ground',
                          'oke-fia-sports-ground', 'oke-baale-junction', 'ogo-oluwa-worship')
               and is_available)
     or exists (select 1 from public.locations
                where slug in ('shrine-garden-park', 'adire-makers-yard', 'ogo-oluwa',
                               'osogbo-grand-mosque', 'oke-fia-community-church') and is_active)
     or exists (select 1 from public.characters c join public.locations l on l.id = c.current_location_id
                where l.slug in ('shrine-garden-park', 'adire-makers-yard', 'ogo-oluwa',
                                 'osogbo-grand-mosque', 'oke-fia-community-church'))
     or not exists (select 1 from public.map_landmarks where id = 'oke-baale-local-government-hq' and is_available)
     or not exists (select 1 from public.map_landmarks where id = 'osogbo-township-stadium' and is_available)
  then raise exception 'Group two removal guard failed'; end if;
end
$$;
