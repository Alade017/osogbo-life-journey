// Older saves can still reference retired destinations.
const retiredLocationSlugs = [
  "adire-makers-yard",
  "eastside-produce-coop",
  "sunrise-health-post",
  "shrine-garden-park",
  "osun-festival-grounds",
  "okada-stand",
];

export const RETIRED_LOCATION_SLUGS = `(${retiredLocationSlugs.join(",")})`;

export function isRetiredLocation(slug: string) {
  return retiredLocationSlugs.includes(slug);
}
