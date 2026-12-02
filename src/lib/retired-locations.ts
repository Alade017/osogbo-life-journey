// Older saves can still reference retired destinations.
const retiredLocationSlugs = [
  "adire-makers-yard",
  "adire-cloth-market",
  "eastside-produce-coop",
  "sunrise-health-post",
];

export const RETIRED_LOCATION_SLUGS = `(${retiredLocationSlugs.join(",")})`;

export function isRetiredLocation(slug: string) {
  return retiredLocationSlugs.includes(slug);
}
