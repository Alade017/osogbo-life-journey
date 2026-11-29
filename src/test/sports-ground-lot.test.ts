import { describe, expect, it } from "vitest";
import {
  SPORTS_GROUND,
  gymMachines,
  insideSportsGym,
  sportsDestinations,
  sportsGroundRoute,
} from "@/game/sports-ground-lot";

describe("Community Sports Ground routes", () => {
  it("reaches each facility from the gate and connects the facilities through their own entrances", () => {
    for (const destination of sportsDestinations) {
      expect(
        sportsGroundRoute(SPORTS_GROUND.spawn, destination.point)?.at(-1),
        destination.label,
      ).toEqual(destination.point);
      expect(sportsGroundRoute(destination.point, SPORTS_GROUND.spawn)).not.toBeNull();
    }
    const [pitch, court, gym] = sportsDestinations;
    const pitchToCourt = sportsGroundRoute(pitch.point, court.point);
    expect(pitchToCourt).toContainEqual([-1, 1]);
    expect(pitchToCourt?.some(([x, z]) => x === 6 && z > -8.75 && z < -5.75)).toBe(true);
    expect(
      sportsGroundRoute(court.point, gym.point)?.some(([x, z]) => x === 6 && z > 7 && z < 10),
    ).toBe(true);
    expect(insideSportsGym(gym.point)).toBe(true);
    expect(insideSportsGym(court.point)).toBe(false);
  });

  it("blocks the compound fence, facility barriers, and gym equipment", () => {
    for (const point of [
      [-21, 13],
      [-1, 7],
      [6, -3],
      [6, 11],
    ] as const) {
      expect(sportsGroundRoute(SPORTS_GROUND.spawn, point)).toBeNull();
    }
    for (const item of gymMachines) {
      expect(sportsGroundRoute(SPORTS_GROUND.spawn, [item.x, item.z])).toBeNull();
    }
  });
});
