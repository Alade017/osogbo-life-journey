import type { PopulationScenePortal } from "./npc-population-portal";
import town from "@/data/osogbo-town.json";
import { districtContainsCell } from "@/lib/osogbo-districts";
import { findTownRoute, type RouteCell } from "./town-route";
import { OJA_OBA_MARKET, ojaObaStalls, findOjaObaRoute, isOjaObaWalkable } from "./oja-oba-market";
import type { VenueFixture } from "@/lib/location-venue-designs";
import type { WalkPoint } from "./grid-walk-path";

/** Actual compound stalls, not the unrelated shared trading hall fixtures. */
export const ojaObaPopulationFixtures: readonly VenueFixture[] = ojaObaStalls.map((stall) => ({
  id: stall.id,
  label: stall.sector,
  detail: "Market stall",
  kind: "counter",
  position: [stall.x, stall.z],
}));

export const ojaObaPopulationNavigation = {
  canWalk: isOjaObaWalkable,
  route: findOjaObaRoute,
  approach(from: WalkPoint, fixture: VenueFixture) {
    const stall = ojaObaStalls.find((item) => item.id === fixture.id);
    return stall ? findOjaObaRoute(from, stall.approach) : null;
  },
};

/** Audit independent road and compound access legs. No claim that their coordinate
 * systems share a continuous entrance or that a vehicle can pick up passengers here.
 */
export function auditOjaObaPopulationAccess() {
  const landmark = town.landmarks.find((item) => item.id === "oja-oba-market");
  const district = town.districts.find((item) => item.id === landmark?.districtId);
  if (!landmark?.grid || !district) return null;
  const { x, z } = landmark.grid;
  const rows = town.grid.rows;
  const frontage: RouteCell[] = [
    [x - 1, z],
    [x + 1, z],
    [x, z - 1],
    [x, z + 1],
  ];
  const roads = frontage.filter(([cx, cz]) => rows[cz]?.[cx] === "r");
  const origins: RouteCell[] = [];
  rows.forEach((row, cz) =>
    Array.from(row).forEach((tile, cx) => {
      if (
        tile === "r" &&
        districtContainsCell(district, cx, cz) &&
        !roads.some((p) => p[0] === cx && p[1] === cz)
      )
        origins.push([cx, cz]);
    }),
  );
  for (const start of origins)
    for (const end of roads) {
      const route = findTownRoute(rows, start, end);
      if (!route || route.cells.length < 2) continue;
      const entry = OJA_OBA_MARKET.spawn;
      const reachableStalls = ojaObaPopulationFixtures.filter(
        (fixture) => ojaObaPopulationNavigation.approach(entry, fixture)?.length,
      );
      return {
        roadRoute: route.cells,
        entry,
        reachableStalls: reachableStalls.map((f) => f.id),
        continuousEntranceVerified: false as const,
      };
    }
  return null;
}

/** Register the logical scene boundary using authored map and compound coordinates.
 * This does not authorize an NPC to spawn at the exterior or confirm departure.
 */
export function createOjaObaPopulationPortal(): PopulationScenePortal | null {
  const audit = auditOjaObaPopulationAccess();
  const landmark = town.landmarks.find((item) => item.id === "oja-oba-market");
  const accessCell = audit?.roadRoute.at(-1);
  if (
    !landmark?.locationSlug ||
    !accessCell ||
    !audit?.reachableStalls.length ||
    !isOjaObaWalkable(audit.entry)
  )
    return null;
  return {
    exterior: {
      destination: {
        kind: "district",
        districtId: landmark.districtId,
        locationSlug: null,
        landmarkId: null,
      },
      accessCell,
    },
    interior: {
      kind: "venue",
      districtId: landmark.districtId,
      locationSlug: landmark.locationSlug,
      landmarkId: landmark.id,
    },
    entry: audit.entry,
    exit: audit.entry,
  };
}
