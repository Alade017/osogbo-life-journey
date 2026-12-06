import type { WalkPoint } from "@/game/grid-walk-path";
import { describe, expect, it } from "vitest";
import {
  bukaDoors,
  bukaLocation,
  bukaSpawn,
  bukaStops,
  canWalkInBuka,
  routeInBuka,
  type BukaArea,
} from "@/game/buka-compound";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";

describe("Mama Sikira Buka compound", () => {
  it("uses the compound scene at the existing landmark", () => {
    const design = getLocationVenueDesign(bukaLocation.id, "");
    expect(design.name).toBe(bukaLocation.name);
    expect(resolveVenueScene(bukaLocation.id, design)).toBe("bukaCompound");
  });

  it("links the forecourt, the buffet hall and the patio on clear paths", () => {
    for (const area of ["forecourt", "hall", "patio"] as const satisfies readonly BukaArea[]) {
      const doors = Object.values(bukaDoors).flatMap<WalkPoint>((door) =>
        door.from === area ? [door.fromPoint] : door.to === area ? [door.toPoint] : [],
      );
      const starts = area === "forecourt" ? [bukaSpawn, ...doors] : doors;
      for (const start of starts) {
        for (const target of [...doors, ...bukaStops[area].map((stop) => stop.approach)]) {
          expect(
            routeInBuka(area, start, target),
            JSON.stringify({ area, start, target }),
          ).not.toBeNull();
        }
      }
      for (const { x, z, label } of bukaStops[area]) {
        expect(canWalkInBuka(area, [x, z]), label).toBe(false);
      }
    }
    expect(canWalkInBuka("hall", [2.5, 4])).toBe(false);
    expect(canWalkInBuka("forecourt", [-7, 2])).toBe(false);
  });
});
