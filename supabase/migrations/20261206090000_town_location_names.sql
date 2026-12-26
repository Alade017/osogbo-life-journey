-- Town layout names: location rows take their display names from src/data/osogbo-town.json,
-- the 14 old districts from the 0035 seed that the town no longer has are deactivated (not deleted),
-- and the four town districts without a row get one. Already applied to the live project.
begin;
update locations l set name = v.name, updated_at = now()
from (values
('olaiya','Olaiya Junction'),
('oja-oba','Oja-Oba'),
('isale-aro','Isale-Aro'),
('ogo-oluwa','Ogo-Oluwa'),
('oke-fia','Oke-Fia'),
('old-garage','Old Garage'),
('abere-ring-road','Abere & Ring Road'),
('ota-efun-testing-ground','Ota-Efun & Testing Ground'),
('riverside','Riverside (Osun Grove Axis)'),
('oke-baale','Oke-Baale'),
('town-market','Town market'),
('civic-court','Civic court'),
('community-police','Fire and Rescue Station'),
('cedar-bank','Cedar Bank'),
('meridian-bank','Meridian Bank'),
('lantern-club','Lantern Club'),
('community-clinic','Community clinic'),
('transit-park','Transit park'),
('osun-mall','Osun Mall'),
('sports-ground','Community sports ground'),
('riverside-food-court','Riverside Food Court'),
('harvest-tech-hub','Harvest Tech Hub'),
('old-town-library','Old Town Library'),
('fish-market','Fish Market'),
('lagoon-hotel','Lagoon Hotel'),
('cinema-star','Cinema Star'),
('fuel-and-go','Fuel and Go Station'),
('youth-arts-centre','Youth Arts Centre'),
('post-office','Post Office'),
('osogbo-central-mosque','Oja-Oba Mosque'),
('east-transit-terminal','East Transit Terminal'),
('neighborhood-play-park','Pulse Play Park'),
('government-area','Ataoja Police Station'),
('state-hospital','Osun Specialist Hospital'),
('student-district','Osogbo School of Art'),
('stadium','Osogbo Township Stadium'),
('art-craft-gallery','Art and Craft Gallery'),
('hair-salon-tailor','Hair Salon and Tailor'),
('shrine-garden-park','Shrine Garden Park'),
('osun-festival-grounds','Osun Festival Grounds'),
('central-church','Community Event Centre'),
('general-hospital','Osun Veterinary Clinic'),
('car-dealership','PrimeRide'),
('okada-stand','Okada Stand'),
('post-office-cafe','Electronics World'),
('central-mosque','Islamic Learning Centre'),
('community-pharmacy','Community Pharmacy')
) as v(slug, name)
where l.slug = v.slug;

update locations set name = 'Olaiya Junction', updated_at = now() where slug = 'city-centre';

update locations set is_active = false, updated_at = now()
where slug in ('residential', 'business-district', 'cultural-district', 'rural-outskirts', 'airport-terminal', 'isale-osun', 'atiku', 'industrial-area', 'aiyegbaju-market', 'osogbo-high-court', 'bola-ige-secretariat', 'mandela-freedom-park', 'osogbo-bank-district', 'adire-cloth-market') and is_active;

insert into locations (slug, name, canvas_x, canvas_y)
values
('isale-aro','Isale-Aro',0.9,0.5),
('abere-ring-road','Abere & Ring Road',0.175,0.0417),
('ota-efun-testing-ground','Ota-Efun & Testing Ground',0.4625,0.9375),
('riverside','Riverside (Osun Grove Axis)',0.475,0.125)
on conflict (slug) do nothing;
commit;