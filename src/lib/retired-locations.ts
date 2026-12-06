// Older saves can still reference retired destinations.
const retiredLocationSlugs = [
  "adire-makers-yard",
  "central-mosque",
  "eastside-produce-coop",
  "sunrise-health-post",
  "shrine-garden-park",
  "osun-festival-grounds",
  "okada-stand",
];
const retiredLandmarkIds = ["osogbo-school-of-art", "town-market"];

export function isRetiredLandmark(id: string) {
  return retiredLandmarkIds.includes(id) || isRetiredLocation(id);
}

export const RETIRED_LOCATION_SLUGS = `(${retiredLocationSlugs.join(",")})`;

export function isRetiredLocation(slug: string) {
  return retiredLocationSlugs.includes(slug);
}
