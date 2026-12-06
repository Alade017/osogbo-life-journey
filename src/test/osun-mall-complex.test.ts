import { describe, expect, it } from "vitest";
import {
  MALL_COMPLEX,
  MALL_LEVELS,
  canWalkInMallComplex,
  mallEscalators,
  mallEscalatorLanding,
  mallStops,
  routeInMallComplex,
  type MallLevel,
} from "@/game/osun-mall-complex";

describe("Osun Mall atrium layout", () => {
  it("connects the forecourt to the entrance and first escalator", () => {
    const entryFlight = mallEscalators[0];
    const landing = mallEscalatorLanding(entryFlight, 0);
    expect(routeInMallComplex(0, MALL_COMPLEX.spawn, landing)?.at(-1)).toEqual(landing);
    for (const stop of mallStops.filter((stop) => stop.level === 0)) {
      expect(routeInMallComplex(0, MALL_COMPLEX.spawn, stop.point)?.at(-1)).toEqual(stop.point);
    }
    expect(canWalkInMallComplex(0, [3.5, 11.7])).toBe(false);
    expect(canWalkInMallComplex(0, [0, 11.7])).toBe(true);
    expect(routeInMallComplex(0, MALL_COMPLEX.spawn, [-12.8, 10.9])?.at(-1)).toEqual([-12.8, 10.9]);
    expect(canWalkInMallComplex(0, [14.3, 1.5])).toBe(false);
  });

  it("allows walking both ways between landings and each destination on the same floor", () => {
    for (const flight of mallEscalators) {
      for (const level of [flight.from, flight.to] as MallLevel[]) {
        const landing = mallEscalatorLanding(flight, level);
        for (const stop of mallStops.filter((entry) => entry.level === level)) {
          expect(routeInMallComplex(level, landing, stop.point)?.at(-1), stop.label).toEqual(
            stop.point,
          );
          expect(routeInMallComplex(level, stop.point, landing)?.at(-1), stop.label).toEqual(
            landing,
          );
        }
        for (const next of mallEscalators.filter(
          (entry) => entry.from === level || entry.to === level,
        )) {
          const nextLanding = mallEscalatorLanding(next, level);
          expect(routeInMallComplex(level, landing, nextLanding)?.at(-1)).toEqual(nextLanding);
        }
      }
      expect(MALL_LEVELS[flight.to].y).toBeGreaterThan(MALL_LEVELS[flight.from].y);
    }
  });

  it("keeps walkers out of upper-floor openings, stairs and display fixtures", () => {
    expect(mallStops.map((stop) => stop.id)).not.toContain("pickup");
    expect(mallStops.map((stop) => stop.id)).not.toContain("supermarket");
    expect(canWalkInMallComplex(1, [-14.4, -6])).toBe(true);
    expect(canWalkInMallComplex(1, [0, 0])).toBe(true);
    expect(canWalkInMallComplex(2, [0, 0])).toBe(false);
    expect(routeInMallComplex(3, [13, 3], [0, 0])).toBeNull();
    expect(canWalkInMallComplex(1, [-7.7, 2])).toBe(false);
    expect(canWalkInMallComplex(1, [15.4, 5.15])).toBe(false);
    expect(canWalkInMallComplex(3, [0, 10])).toBe(false);
    expect(canWalkInMallComplex(3, [12, 11])).toBe(true);
    expect(canWalkInMallComplex(3, [15.55, 2.3])).toBe(false);
  });
});
