import { describe, expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import {
  BEAUTY_SPA_ID,
  BEAUTY_SPA_NAME,
  canWalkAtSpa,
  crossesSpaDoor,
  spaExteriorDoors,
  spaGate,
  spaInteriorDoors,
  spaPublicOpening,
  spaRoute,
  spaSpawn,
  spaStops,
} from "@/game/beauty-spa";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";

describe("Beauty Salon & Spa", () => {
  it("reuses the original Olaiya pin and opens a dedicated venue", () => {
    expect(town.landmarks.find(({ id }) => id === BEAUTY_SPA_ID)?.label).toBe(BEAUTY_SPA_NAME);
    expect(resolveVenueScene(BEAUTY_SPA_ID, getLocationVenueDesign(BEAUTY_SPA_ID, ""))).toBe(
      "beautySpa",
    );
  });

  it("walks through the gate and connects both exterior doors to every interior stop", () => {
    for (const door of Object.values(spaExteriorDoors)) {
      const outside = spaRoute("forecourt", spaSpawn, door.forecourt);
      expect(outside?.at(-1)).toEqual(door.forecourt);
      expect(crossesSpaDoor(outside ?? [], spaGate)).toBe(true);
      for (const stop of spaStops.salon) {
        expect(spaRoute("salon", door.salon, stop.point)?.at(-1), stop.label).toEqual(stop.point);
        expect(spaRoute("salon", stop.point, door.salon)?.at(-1), stop.label).toEqual(door.salon);
      }
    }
  });

  it("passes through the reception opening, corridor door and individual treatment doors", () => {
    for (const id of ["massage", "facial", "sauna", "restroom"] as const) {
      const stop = spaStops.salon.find((entry) => entry.id === id)!;
      const route = spaRoute("salon", spaExteriorDoors.front.salon, stop.point) ?? [];
      for (const door of [spaPublicOpening, spaInteriorDoors.corridor, spaInteriorDoors[id]]) {
        expect(crossesSpaDoor(route, door), id).toBe(true);
      }
    }
    expect(canWalkAtSpa("salon", [-4.5, -5.5])).toBe(false);
    expect(canWalkAtSpa("salon", [0, -14.5])).toBe(false);
  });
});
