import { ATAOJA_STATION_LANDMARK, ataojaArrivalSearch } from "@/game/ataoja-station";
import { BEAUTY_SPA_DISTRICT, BEAUTY_SPA_ID } from "@/game/beauty-spa";
import { bukaLocation } from "@/game/buka-compound";
/** Explicit links connect fictional map markers to stable server location slugs. */
export const MAP_LANDMARK_LOCATION_SLUG: Record<string, string | null> = {
  "art-craft-gallery": "art-craft-gallery",
  "osogbo-school-of-art": "uniosun-main-campus",
  "central-church": "central-church",
  "community-pharmacy": "community-pharmacy",
  "general-hospital": "general-hospital",
  "state-hospital": "state-hospital",
  "fuel-station": "car-dealership",
  "hair-salon-tailor": "hair-salon-tailor",
  "post-office-cafe": "post-office-cafe",
  "olaiya-junction": "city-centre",
  "civic-court": "civic-court",
  "community-police": "community-police",
  "cedar-bank": "cedar-bank",
  "meridian-bank": "meridian-bank",
  "lantern-club": "lantern-club",
  "community-clinic": "community-clinic",
  "transit-park": "transit-park",
  "sports-ground": "sports-ground",
  "osun-mall": "osun-mall",
  "riverside-food-court": "riverside-food-court",
  "elegance-tech-hub": "elegance-tech-hub",
  "old-town-library": "old-town-library",
  "lagoon-hotel": "lagoon-hotel",
  "cinema-star": "cinema-star",
  "fuel-and-go": "fuel-and-go",
  "youth-arts-centre": "youth-arts-centre",
  "post-office": "post-office",
  "fish-market": "fish-market",
  "osogbo-central-mosque": "osogbo-central-mosque",
  "east-transit-terminal": "east-transit-terminal",
  "freedom-park": "freedom-park",
  "oja-oba-market": "oja-oba",
  "ataoja-police-station": "government-area",
  "oke-baale-local-government-hq": "oke-baale",
  "osogbo-township-stadium": "stadium",
  "oke-fia-flyover": "oke-fia",
  "olaiya-central": "city-centre",
  "olaiya-fuel-pumps": null,
  "olaiya-mini-mart": null,
  "olaiya-vulcanizer": null,
  "olaiya-atm": null,
  "olaiya-bank-lobby": null,
  "olaiya-adire-vats": null,
  "olaiya-adire-racks": null,
  "olaiya-market-stalls": null,
  "olaiya-buka": "city-centre",
  "olaiya-barber": "city-centre",
  "olaiya-pos": null,
  "olaiya-accessory": null,
  "olaiya-transit": null,
};

/** Resolve career travel from the existing location registry, not guessed coordinates. */
export function workplaceMapHref(locationSlug: string): string {
  return "/map?" + new URLSearchParams({ workplace: locationSlug }).toString();
}

export function resolveWorkplaceLandmark<T extends { id: string }>(
  slug: string,
  candidates: readonly T[],
  availableIds: readonly string[],
): T | null {
  const available = new Set(availableIds);
  const matches = candidates.filter(
    (candidate) => available.has(candidate.id) && MAP_LANDMARK_LOCATION_SLUG[candidate.id] === slug,
  );
  return (
    matches.find((candidate) => candidate.id === slug) ??
    (matches.length === 1 ? matches[0]! : null)
  );
}

/** Travel arrival search: direct-entry venues need their landmark so the venue opens, not the district. */
export function mapArrivalSearch(
  slug: string,
  landmarkId?: string | null,
):
  | { landmark: typeof ATAOJA_STATION_LANDMARK | typeof BEAUTY_SPA_ID | typeof bukaLocation.id }
  | undefined {
  if (landmarkId === bukaLocation.id && slug === bukaLocation.district)
    return { landmark: bukaLocation.id };
  if (landmarkId === BEAUTY_SPA_ID && slug === BEAUTY_SPA_DISTRICT)
    return { landmark: BEAUTY_SPA_ID };
  return ataojaArrivalSearch(slug, landmarkId);
}
