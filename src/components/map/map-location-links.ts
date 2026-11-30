/** Explicit links connect fictional map markers to stable server location slugs. */
export const MAP_LANDMARK_LOCATION_SLUG: Record<string, string | null> = {
  "shrine-garden-park": "shrine-garden-park",
  "osun-festival-grounds": "osun-festival-grounds",
  "art-craft-gallery": "art-craft-gallery",
  "central-mosque": "central-mosque",
  "central-church": "central-church",
  "community-pharmacy": "community-pharmacy",
  "general-hospital": "general-hospital",
  "state-hospital": "state-hospital",
  "fuel-station": "fuel-station",
  "okada-stand": "okada-stand",
  "hair-salon-tailor": "hair-salon-tailor",
  "cinema-event-hall": "cinema-event-hall",
  "post-office-cafe": "post-office-cafe",
  "olaiya-junction": "city-centre",
  "town-market": "town-market",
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
  "harvest-tech-hub": "harvest-tech-hub",
  "old-town-library": "old-town-library",
  "lagoon-hotel": "lagoon-hotel",
  "cinema-star": "cinema-star",
  "fuel-and-go": "fuel-and-go",
  "youth-arts-centre": "youth-arts-centre",
  "post-office": "post-office",
  "fish-market": "fish-market",
  "mosque-square": "oja-oba",
  "east-transit-terminal": "east-transit-terminal",
  "neighborhood-play-park": "neighborhood-play-park",
  "oja-oba-market": "oja-oba",
  "ataoja-police-station": "government-area",
  "oke-baale-local-government-hq": "oke-baale",
  "osogbo-school-of-art": "student-district",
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
  "olaiya-buka": null,
  "olaiya-barber": null,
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
