// Older saves can still reference retired destinations.
const retiredLocationSlugs = [
  "adire-makers-yard",
  "central-mosque",
  "eastside-produce-coop",
  "sunrise-health-post",
  "shrine-garden-park",
  "osun-festival-grounds",
  "okada-stand",
  "osogbo-grand-mosque",
  "oke-fia-community-church",
  "ogo-oluwa",
  "town-market",
];
const retiredLandmarkIds = [
  "osogbo-school-of-art",
  "town-market",
  "ogo-oluwa-worship",
  "ogo-oluwa-sports-ground",
  "oke-fia-sports-ground",
  "oke-baale-junction",
  "eastside-produce-coop",
];

export function isRetiredLandmark(id: string) {
  return retiredLandmarkIds.includes(id) || isRetiredLocation(id);
}

export const RETIRED_LOCATION_SLUGS = `(${retiredLocationSlugs.join(",")})`;

export function isRetiredLocation(slug: string) {
  return retiredLocationSlugs.includes(slug);
}
