import { describe, expect, it } from "vitest";
import {
  ATAOJA_STATION_DISTRICT,
  ATAOJA_STATION_LANDMARK,
  ataojaArrivalSearch,
  ataojaStation,
  ataojaStops,
  canWalkAtAtaoja,
  ataojaRoute,
} from "@/game/ataoja-station";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";
import { MAP_LANDMARK_LOCATION_SLUG } from "@/components/map/map-location-links";

describe("Ataoja Police Station", () => {
  it("selects the scene independently of the shared district", () => {
    expect(MAP_LANDMARK_LOCATION_SLUG[ATAOJA_STATION_LANDMARK]).toBe(ATAOJA_STATION_DISTRICT);
    expect(ataojaArrivalSearch(ATAOJA_STATION_DISTRICT, ATAOJA_STATION_LANDMARK)).toEqual({
      landmark: ATAOJA_STATION_LANDMARK,
    });
    expect(ataojaArrivalSearch(ATAOJA_STATION_DISTRICT, "ataoja-palace")).toBeUndefined();
    expect(ataojaArrivalSearch("civic-court", ATAOJA_STATION_LANDMARK)).toBeUndefined();
    expect(
      resolveVenueScene(
        ATAOJA_STATION_LANDMARK,
        getLocationVenueDesign(ATAOJA_STATION_LANDMARK, ""),
      ),
    ).toBe("ataojaStation");
  });

  it("connects the front gate, fleet overview, entrance and every public desk", () => {
    for (const [area, start] of [
      ["compound", ataojaStation.spawn],
      ["intake", ataojaStation.innerApproach],
    ] as const) {
      const door = area === "compound" ? ataojaStation.outerApproach : ataojaStation.innerApproach;
      expect(ataojaRoute(area, start, door)?.at(-1)).toEqual(door);
      for (const { point } of ataojaStops[area]) {
        expect(ataojaRoute(area, door, point)?.at(-1)).toEqual(point);
        expect(ataojaRoute(area, point, door)?.at(-1)).toEqual(door);
      }
    }
  });

  it("keeps players out of fleet parking, furniture and the staff wing", () => {
    expect(canWalkAtAtaoja("compound", [ataojaStation.fleet.x, ataojaStation.fleet.z])).toBe(false);
    expect(canWalkAtAtaoja("compound", ataojaStation.entrance)).toBe(false);
    expect(canWalkAtAtaoja("intake", [-9, -8.6])).toBe(false);
    expect(canWalkAtAtaoja("intake", [0, ataojaStation.staffLineZ - 1])).toBe(false);
  });
});
