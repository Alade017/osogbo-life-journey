import { describe, expect, it } from "vitest";
import {
  MALL_COMPLEX,
  MALL_LEVELS,
  canWalkInMallComplex,
  mallBackZone,
  mallShopFixtures,
  mallStops,
  routeInMallComplex,
} from "@/game/osun-mall-complex";

describe("Osun Mall single ground floor", () => {
  it("is one level, 37 m wide and 46 m deep, fronted by the forecourt", () => {
    expect(MALL_LEVELS).toHaveLength(1);
    expect(MALL_LEVELS[0].y).toBe(0);
    expect(MALL_COMPLEX.width).toBe(37);
    expect(MALL_COMPLEX.depth).toBe(46);
    expect(MALL_COMPLEX.frontEdge - MALL_COMPLEX.backEdge).toBe(MALL_COMPLEX.depth);
    expect(MALL_COMPLEX.centerZ).toBe((MALL_COMPLEX.frontEdge + MALL_COMPLEX.backEdge) / 2);
  });

  it("connects the forecourt to every section and the entrance", () => {
    for (const stop of mallStops) {
      expect(routeInMallComplex(0, MALL_COMPLEX.spawn, stop.point)?.at(-1), stop.label).toEqual(
        stop.point,
      );
      expect(routeInMallComplex(0, stop.point, [0, 10])?.at(-1), stop.label).toEqual([0, 10]);
    }
  });

  it("keeps the entrance glass closed except at the doorway", () => {
    expect(canWalkInMallComplex(0, [3.5, 11.7])).toBe(false);
    expect(canWalkInMallComplex(0, [0, 11.7])).toBe(true);
  });

  it("places the food court, fashion and arcade at the back of the floor", () => {
    const back = mallBackZone(mallShopFixtures.foodCounter);
    expect(back.z).toBeLessThan(-20);
    expect(back.z - back.depth / 2).toBeGreaterThan(MALL_COMPLEX.backEdge);
    for (const stop of mallStops.filter((entry) =>
      ["food", "fashion", "arcade"].includes(entry.id),
    )) {
      expect(stop.point[1], stop.label).toBeLessThan(-8);
    }
  });

  it("keeps the retail counters and the walkway between them clear", () => {
    expect(canWalkInMallComplex(0, [15.4, 5.15])).toBe(false);
    expect(canWalkInMallComplex(0, [0, 0])).toBe(true);
    expect(canWalkInMallComplex(0, [-7.7, 2])).toBe(true);
    expect(canWalkInMallComplex(0, [0, MALL_COMPLEX.backEdge])).toBe(false);
    expect(canWalkInMallComplex(0, [MALL_COMPLEX.width, 0])).toBe(false);
  });

  it("does not expose any upper floors or escalators", () => {
    const ids = mallStops.map((stop) => stop.id);
    expect(ids).not.toContain("balcony");
    expect(ids).not.toContain("pickup");
    expect(ids).not.toContain("supermarket");
  });
});
