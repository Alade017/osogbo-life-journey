-- Rename the Elegance Tech Hub location slug from harvest-tech-hub to elegance-tech-hub.
-- Applied to production as "rename_harvest_tech_hub_slug_to_elegance".

update public.locations set slug = 'elegance-tech-hub' where slug = 'harvest-tech-hub';

update public.locations set neighbor_slugs = array_replace(neighbor_slugs, 'harvest-tech-hub', 'elegance-tech-hub')
  where 'harvest-tech-hub' = any(neighbor_slugs);

update public.map_landmarks set id = 'elegance-tech-hub' where id = 'harvest-tech-hub';
