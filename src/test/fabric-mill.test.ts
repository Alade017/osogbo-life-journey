import { describe, expect, it } from "vitest";
import {
  FABRIC_MILL_SLUG,
  canWalkAtFabricMill,
  fabricMill,
  fabricMillRoute,
  fabricMillStops,
} from "@/game/fabric-mill";
import { destinationSceneRoute } from "@/lib/destination-scene-route";
import { getLocationVenueDesign, hasLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";

describe("Oja-Oba Fabric Mill", () => {
  it("opens its own venue at the current supplier destination", () => {
    expect(hasLocationVenueDesign(FABRIC_MILL_SLUG)).toBe(true);
    const design = getLocationVenueDesign(FABRIC_MILL_SLUG, "Oja-Oba Fabric Mill");
    expect(resolveVenueScene(FABRIC_MILL_SLUG, design)).toBe("fabricMill");
    expect(destinationSceneRoute({ slug: FABRIC_MILL_SLUG, type: "shop" })).toBeNull();
  });

  it("connects both compound entrances to every showroom stop", () => {
    for (const door of Object.values(fabricMill.doors)) {
      expect(fabricMillRoute("compound", fabricMill.spawn, door.compound)?.at(-1)).toEqual(
        door.compound,
      );
      for (const stop of fabricMillStops.showroom) {
        expect(fabricMillRoute("showroom", door.showroom, stop.point)?.at(-1), stop.label).toEqual(
          stop.point,
        );
      }
    }
    expect(
      fabricMillRoute("compound", fabricMill.doors.dispatch.compound, [16.5, -9.5]),
    ).not.toBeNull();
  });

  it("keeps routes clear of trucks, pallet stacks, shelving and worktables", () => {
    for (const { x, z } of [...fabricMill.trucks, ...fabricMill.pallets])
      expect(canWalkAtFabricMill("compound", [x, z])).toBe(false);
    for (const { x, z } of [...fabricMill.racks, ...fabricMill.worktables])
      expect(canWalkAtFabricMill("showroom", [x, z])).toBe(false);
    expect(canWalkAtFabricMill("compound", [0, -4])).toBe(false);
  });
});
