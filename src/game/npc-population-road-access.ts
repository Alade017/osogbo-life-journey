import town from "@/data/osogbo-town.json";
import { isPlayableLocationRecord } from "./playable-district";
import type { RouteCell } from "./town-route";
import { UNIOSUN_CAMPUS_POPULATION_PLACE } from "./npc-population-campus";

type RoadPlace = {
  id: string;
  locationSlug: string | null;
  districtId: string;
  grid?: { x: number; z: number } | null;
  category: string;
  neighborhoodAnchor?: boolean;
};

export type PopulationRoadAccess = Readonly<{
  landmarkId: string;
  locationSlug: string;
  districtId: string;
  roadCells: readonly RouteCell[];
  /** Road frontage is not a verified entrance or a boarding station. */
  entranceVerified: false;
}>;

/** Discover only directly adjacent road cells, not arbitrary nearest-road snaps.
 * Ambiguous slugs retain separate landmark identities. No interior access is inferred.
 */
export function populationRoadAccess(
  locations: readonly unknown[],
): readonly PopulationRoadAccess[] {
  const active = new Set(
    locations.filter(isPlayableLocationRecord).map((location) => location.slug),
  );
  const rows = town.grid.rows;
  const places: readonly RoadPlace[] = [...town.landmarks, UNIOSUN_CAMPUS_POPULATION_PLACE];
  return places.flatMap((landmark) => {
    if (
      !landmark.locationSlug ||
      !active.has(landmark.locationSlug) ||
      !landmark.grid ||
      landmark.category === "junction" ||
      landmark.neighborhoodAnchor === false
    )
      return [];
    const { x, z } = landmark.grid;
    const building = town.grid.buildings.find((item) => item.placeId === landmark.id);
    const cells: RouteCell[] = [];
    const add = (cx: number, cz: number) => {
      if (rows[cz]?.[cx] === "r" && !cells.some((cell) => cell[0] === cx && cell[1] === cz))
        cells.push([cx, cz]);
    };
    if (building) {
      for (let offset = 0; offset < 2; offset++) {
        add(building.x + offset, building.z - 1);
        add(building.x + offset, building.z + 2);
        add(building.x - 1, building.z + offset);
        add(building.x + 2, building.z + offset);
      }
    } else {
      add(x - 1, z);
      add(x + 1, z);
      add(x, z - 1);
      add(x, z + 1);
    }
    return [
      {
        landmarkId: landmark.id,
        locationSlug: landmark.locationSlug,
        districtId: landmark.districtId,
        roadCells: cells,
        entranceVerified: false as const,
      },
    ];
  });
}
