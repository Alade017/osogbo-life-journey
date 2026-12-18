/**
 * UNIOSUN Main Campus as an NPC-only destination. The campus has no map pin (it was retired on
 * purpose), so NPCs reach it through the campus scene's own slug rather than a town landmark.
 */
export const UNIOSUN_CAMPUS_POPULATION_PLACE = {
  id: "uniosun-main-campus",
  locationSlug: "uniosun-main-campus",
  districtId: "oke-baale",
  grid: { x: 5, z: 22 },
  category: "school",
} as const;
