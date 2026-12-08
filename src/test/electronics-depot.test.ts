import { describe, expect, it } from "vitest";
import {
  ELECTRONICS_DEPOT_SLUG,
  canWalkAtElectronicsDepot,
  electronicsDepot,
  electronicsDepotRoute,
  electronicsDepotStops,
} from "@/game/electronics-depot";
import { wholesaleDepot } from "@/game/wholesale-depot";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";

describe("Oja-Oba Electronics Depot", () => {
  it("opens the wholesale destination's dedicated scene", () => {
    expect(
      resolveVenueScene(ELECTRONICS_DEPOT_SLUG, getLocationVenueDesign(ELECTRONICS_DEPOT_SLUG, "")),
    ).toBe("electronicsDepot");
  });
  it("connects the compound and covered dock to the racks, counter and staging area", () => {
    for (const door of Object.values(wholesaleDepot.doors)) {
      expect(
        electronicsDepotRoute("compound", wholesaleDepot.spawn, door.compound)?.at(-1),
      ).toEqual(door.compound);
      for (const stop of electronicsDepotStops.showroom) {
        expect(
          electronicsDepotRoute("showroom", door.showroom, stop.point)?.at(-1),
          stop.id,
        ).toEqual(stop.point);
        expect(
          electronicsDepotRoute("showroom", stop.point, door.showroom)?.at(-1),
          stop.id,
        ).toEqual(door.showroom);
      }
    }
  });
  it("routes around the warehouse fixtures and outdoor vehicles", () => {
    for (const f of [
      ...electronicsDepot.racks,
      ...electronicsDepot.forklifts,
      ...electronicsDepot.staging,
    ])
      expect(canWalkAtElectronicsDepot("showroom", [f.x, f.z])).toBe(false);
    for (const f of wholesaleDepot.trucks)
      expect(canWalkAtElectronicsDepot("compound", [f.x, f.z])).toBe(false);
  });
});
