import { describe, expect, it } from "vitest";
import {
  canWalkAtElectronicsWorld,
  ELECTRONICS_WORLD_SLUG,
  electronicsWorldRoute,
  showroom,
  showroomComputerTables,
  showroomParkedCars,
  showroomPlanters,
  showroomStops,
} from "@/game/electronics-world";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";

describe("Electronics World showroom", () => {
  it("uses its dedicated scene on the existing destination", () => {
    const venue = getLocationVenueDesign(ELECTRONICS_WORLD_SLUG, "Legacy destination name");
    expect(venue.name).toBe("Electronics World");
    expect(resolveVenueScene(ELECTRONICS_WORLD_SLUG, venue)).toBe("electronicsWorld");
  });

  it("keeps public stops reachable from the entrance and back", () => {
    const approach = electronicsWorldRoute("forecourt", showroom.spawn, showroom.outsideDoor);
    expect(approach?.at(-1)).toEqual(showroom.outsideDoor);
    for (const { point } of showroomStops.showroom) {
      const path = electronicsWorldRoute("showroom", showroom.insideDoor, point);
      expect(path?.at(-1)).toEqual(point);
      expect(path?.every((step) => canWalkAtElectronicsWorld("showroom", step))).toBe(true);
      expect(electronicsWorldRoute("showroom", point, showroom.insideDoor)?.at(-1)).toEqual(
        showroom.insideDoor,
      );
    }
  });

  it("keeps the player outside display fixtures, the stockroom and parking obstacles", () => {
    for (const { x, z } of [showroom.stockroom, showroom.fridges, ...showroomComputerTables]) {
      expect(canWalkAtElectronicsWorld("showroom", [x, z])).toBe(false);
    }
    for (const { x, z } of [...showroomPlanters, ...showroomParkedCars]) {
      expect(canWalkAtElectronicsWorld("forecourt", [x, z])).toBe(false);
    }
  });
});
