import { describe, expect, it } from "vitest";
import {
  SALON_TAILOR_SLUG,
  salonTailor,
  salonTailorRoute,
  salonTailorStops,
  canWalkAtSalonTailor,
} from "@/game/salon-tailor";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { MAP_LANDMARK_LOCATION_SLUG } from "@/components/map/map-location-links";

describe("Hair Salon & Tailor", () => {
  it("registers one scene on the existing landmark", () => {
    expect(MAP_LANDMARK_LOCATION_SLUG[SALON_TAILOR_SLUG]).toBe(SALON_TAILOR_SLUG);
    const venue = getLocationVenueDesign(SALON_TAILOR_SLUG, "Hair Salon and Tailor");
    expect(resolveVenueScene(SALON_TAILOR_SLUG, venue)).toBe("salonTailor");
  });

  it("walks from the forecourt to the shared entrance and from the reception to both zones", () => {
    expect(
      salonTailorRoute("forecourt", salonTailor.spawn, salonTailor.outsideDoor)?.at(-1),
    ).toEqual(salonTailor.outsideDoor);
    const reception = salonTailorStops.studio.find(({ id }) => id === "reception")!.point;
    expect(salonTailorRoute("studio", salonTailor.insideDoor, reception)?.at(-1)).toEqual(
      reception,
    );
    for (const stop of salonTailorStops.studio) {
      expect(salonTailorRoute("studio", reception, stop.point)?.at(-1), stop.label).toEqual(
        stop.point,
      );
      expect(
        salonTailorRoute("studio", stop.point, salonTailor.insideDoor)?.at(-1),
        stop.label,
      ).toEqual(salonTailor.insideDoor);
    }
    const fitting = salonTailorStops.studio.find(({ id }) => id === "fitting")!.point;
    const styling = salonTailorStops.studio.find(({ id }) => id === "styling")!.point;
    expect(salonTailorRoute("studio", fitting, styling)?.at(-1)).toEqual(styling);
  });

  it("keeps the character clear of display furniture and preserves the deeper tailoring footprint", () => {
    expect(canWalkAtSalonTailor("studio", [0, salonTailor.reception.z])).toBe(false);
    expect(canWalkAtSalonTailor("studio", [-5, -14.5])).toBe(true);
    expect(canWalkAtSalonTailor("studio", [5, -14.5])).toBe(false);
    expect(canWalkAtSalonTailor("studio", [0, -8])).toBe(true);
  });
});
