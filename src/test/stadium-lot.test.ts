import { describe, expect, it } from "vitest";
import {
  isStadiumWalkable,
  STADIUM,
  stadiumBenches,
  stadiumRoute,
  stadiumStops,
  stadiumWorldPoint,
  standTop,
} from "@/game/stadium-lot";
import { destinationSceneRoute } from "@/lib/destination-scene-route";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";

describe("Osogbo Township Stadium", () => {
  it("loads the dedicated venue on confirmed arrival at the seeded stadium location", () => {
    expect(destinationSceneRoute({ slug: "stadium", type: "recreation" })).toBeNull();
    expect(resolveVenueScene("stadium", getLocationVenueDesign("stadium", "Stadium"))).toBe(
      "stadium",
    );
  });

  it("connects all destinations to the gate and back", () => {
    for (const { point, label } of stadiumStops) {
      expect(stadiumRoute(STADIUM.spawn, point)?.at(-1), label).toEqual(stadiumWorldPoint(point));
      expect(stadiumRoute(point, STADIUM.spawn)?.at(-1), label).toEqual(
        stadiumWorldPoint(STADIUM.spawn),
      );
    }
  });

  it("reaches the elevated landing through the stair aisle with intermediate heights", () => {
    const route = stadiumRoute([0, -34], [0, standTop - 2]);
    const elevations = route?.map((point) => point[1]) ?? [];
    expect(elevations.at(-1)).toBeCloseTo(STADIUM.standRows * STADIUM.rise + 0.04);
    expect(elevations.filter((value, i) => i && value > elevations[i - 1]!).length).toBeGreaterThan(
      STADIUM.standRows,
    );
    expect(isStadiumWalkable([5, STADIUM.standFront - 2])).toBe(false);
    expect(isStadiumWalkable([0, STADIUM.standFront - 2])).toBe(true);
  });

  it("blocks seating, locker walls, benches and the gate perimeter", () => {
    expect(isStadiumWalkable([12, STADIUM.gateZ])).toBe(false);
    expect(isStadiumWalkable([0, STADIUM.gateZ])).toBe(true);
    expect(isStadiumWalkable([-4, 37])).toBe(false);
    expect(isStadiumWalkable([-4, 42])).toBe(true);
    expect(isStadiumWalkable([stadiumBenches[0]!.x, stadiumBenches[0]!.z])).toBe(false);
    expect(isStadiumWalkable([Infinity, 0])).toBe(false);
  });
});
