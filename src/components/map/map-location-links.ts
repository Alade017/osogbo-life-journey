import { ataojaArrivalSearch } from "@/game/ataoja-station";
import townData from "@/data/osogbo-town.json";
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

const SHARED_LOCATION_DEFAULT_LANDMARK: Record<string, string> = {
  "city-centre": "olaiya-junction",
};

const SHARED_LOCATION_SLUGS = new Set(
  Object.values(MAP_LANDMARK_LOCATION_SLUG).filter(
    (slug, index, all) => slug !== null && all.indexOf(slug) !== index,
  ),
);

/** A place that shares its location with another place needs its own venue scene. */
export function sharedLocationLandmarkId(slug: string, landmarkId?: string | null): string | null {
  if (!landmarkId || !SHARED_LOCATION_SLUGS.has(slug)) return null;
  if (MAP_LANDMARK_LOCATION_SLUG[landmarkId] !== slug) return null;
  if (SHARED_LOCATION_DEFAULT_LANDMARK[slug] === landmarkId) return null;
  return landmarkId;
}

export function isSharedLocationPlace(landmarkId: string): boolean {
  const slug = MAP_LANDMARK_LOCATION_SLUG[landmarkId];
  return Boolean(slug && sharedLocationLandmarkId(slug, landmarkId));
}

export function placeLabel(landmarkId: string): string | null {
  const landmarks = townData.landmarks as { id: string; label: string }[];
  return landmarks.find((item) => item.id === landmarkId)?.label ?? null;
}

/** Travel arrival search: places that share a location need their landmark so their own venue opens. */
export function mapArrivalSearch(
  slug: string,
  landmarkId?: string | null,
): { landmark: string } | undefined {
  const shared = sharedLocationLandmarkId(slug, landmarkId);
  if (shared) return { landmark: shared };
  return ataojaArrivalSearch(slug, landmarkId);
}

/** Olaiya street objects: shown only in the 3D street view, not as map places. */
export const STREET_OBJECT_LANDMARK_IDS: ReadonlySet<string> = new Set([
  "olaiya-fuel-pumps",
  "olaiya-mini-mart",
  "olaiya-vulcanizer",
  "olaiya-atm",
  "olaiya-bank-lobby",
  "olaiya-adire-vats",
  "olaiya-adire-racks",
  "olaiya-market-stalls",
  "olaiya-pos",
  "olaiya-accessory",
  "olaiya-transit",
]);
