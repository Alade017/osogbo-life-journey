import { describe, expect, it } from "vitest";
import {
  DRINKS_DEPOT_SLUG,
  canWalkAtDrinksDepot,
  drinksDepot,
  drinksDepotRoute,
  drinksDepotStops,
} from "@/game/drinks-depot";
import { wholesaleDepot } from "@/game/wholesale-depot";
import { destinationSceneRoute } from "@/lib/destination-scene-route";
import { getLocationVenueDesign, hasLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";

describe("Oja-Oba Drinks Depot", () => {
  it("opens a dedicated scene at the existing supplier location", () => {
    expect(hasLocationVenueDesign(DRINKS_DEPOT_SLUG)).toBe(true);
    expect(
      resolveVenueScene(DRINKS_DEPOT_SLUG, getLocationVenueDesign(DRINKS_DEPOT_SLUG, "")),
    ).toBe("drinksDepot");
    expect(destinationSceneRoute({ slug: DRINKS_DEPOT_SLUG, type: "shop" })).toBeNull();
  });

  it("connects the public entrance, crate aisles and cold room to dispatch", () => {
    for (const door of Object.values(wholesaleDepot.doors)) {
      expect(drinksDepotRoute("compound", wholesaleDepot.spawn, door.compound)?.at(-1)).toEqual(
        door.compound,
      );
      for (const stop of drinksDepotStops.showroom) {
        expect(drinksDepotRoute("showroom", door.showroom, stop.point)?.at(-1), stop.id).toEqual(
          stop.point,
        );
        expect(drinksDepotRoute("showroom", stop.point, door.showroom)?.at(-1), stop.id).toEqual(
          door.showroom,
        );
      }
    }
  });

  it("blocks stock, the forklift and cold room walls while keeping its doorway clear", () => {
    const { racks, coldRoom, forklift, stockStacks } = drinksDepot;
    for (const { x, z } of [...racks, ...coldRoom.front, ...stockStacks, coldRoom.west, forklift])
      expect(canWalkAtDrinksDepot("showroom", [x, z])).toBe(false);
    expect(canWalkAtDrinksDepot("showroom", [3.25, -11.4])).toBe(true);
  });
});
