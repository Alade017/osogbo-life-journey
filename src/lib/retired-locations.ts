// Older saves can still reference retired destinations.
const retiredLocationSlugs = [
  "adire-makers-yard",
  "central-mosque",
  "eastside-produce-coop",
  "sunrise-health-post",
  "shrine-garden-park",
  "okada-stand",
  "osogbo-grand-mosque",
  "oke-fia-community-church",
  "ogo-oluwa",
  "town-market",
  "student-district",
  "residential",
  "cultural-district",
  "aiyegbaju-market",
  "adire-cloth-market",
  "atiku",
  "bola-ige-secretariat",
  "business-district",
  "cinema-event-hall",
  "industrial-area",
  "isale-osun",
  "mandela-freedom-park",
  "osogbo-bank-district",
  "osogbo-high-court",
  "rural-outskirts",
  "airport-terminal",
];
const retiredLandmarkIds = [
  "osogbo-school-of-art",
  "town-market",
  "ogo-oluwa-worship",
  "ogo-oluwa-sports-ground",
  "oke-fia-sports-ground",
  "oke-baale-junction",
  "eastside-produce-coop",
  "oke-baale-school",
  "aleku-wodo-school",
  "ataoja-community-school",
];

export function isRetiredLandmark(id: string) {
  return retiredLandmarkIds.includes(id) || isRetiredLocation(id);
}

export const RETIRED_LOCATION_SLUGS = `(${retiredLocationSlugs.join(",")})`;

export function isRetiredLocation(slug: string) {
  return retiredLocationSlugs.includes(slug);
}
