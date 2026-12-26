import { describe, expect, it } from "vitest";
import {
  findOjaObaRoute,
  isOjaObaWalkable,
  OJA_OBA_MARKET,
  ojaObaServiceBuildings,
  ojaObaStalls,
} from "@/game/oja-oba-market";

describe("Oja-Oba Central Market paths", () => {
  it("can walk between the gate, both sides of the market and the delivery lane", () => {
    for (const stall of ojaObaStalls) {
      const route = findOjaObaRoute(OJA_OBA_MARKET.spawn, stall.approach);
      expect(route?.at(-1)).toEqual(stall.approach);
      expect(findOjaObaRoute(stall.approach, OJA_OBA_MARKET.delivery)?.at(-1)).toEqual(
        OJA_OBA_MARKET.delivery,
      );
    }
  });

  it("keeps the rear buildings and walls blocked", () => {
    for (const building of ojaObaServiceBuildings) {
      expect(findOjaObaRoute(OJA_OBA_MARKET.spawn, [building.x, building.z])).toBeNull();
    }
    expect(isOjaObaWalkable([9, OJA_OBA_MARKET.gateZ])).toBe(false);
    expect(isOjaObaWalkable([0, OJA_OBA_MARKET.gateZ])).toBe(true);
    expect(isOjaObaWalkable([NaN, 0])).toBe(false);
  });

  it("keeps every segment clear when walking around a row of stalls", () => {
    const from = ojaObaStalls[0]!.approach;
    const oppositeAisle = [-14, 5] as const;
    const route = findOjaObaRoute(from, oppositeAisle);
    expect(route?.length).toBeGreaterThan(1);
    const points = [from, ...route!];
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1]!;
      const [dx, dz] = points[i]!;
      const steps = Math.ceil(Math.hypot(x - dx, z - dz) * 20);
      for (let t = 0; t <= steps; t++) {
        expect(isOjaObaWalkable([x + ((dx - x) * t) / steps, z + ((dz - z) * t) / steps])).toBe(
          true,
        );
      }
    }
  });
});
