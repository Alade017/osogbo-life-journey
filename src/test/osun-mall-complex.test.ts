import { describe, expect, it } from "vitest";
import {
  MALL_COMPLEX,
  MALL_LEVELS,
  canWalkInMallComplex,
  mallArcadeCabinets,
  mallCinemaSeats,
  mallDiningSeats,
  mallEscalatorLanding,
  mallEscalators,
  mallFoodCounters,
  mallStopById,
  mallStops,
  routeInMallComplex,
} from "@/game/osun-mall-complex";

describe("Osun Mall two-storey layout", () => {
  it("has a ground floor and a first floor with a 37 m x 46 m footprint", () => {
    expect(MALL_LEVELS.map((level) => level.name)).toEqual(["Ground floor", "First floor"]);
    expect(MALL_COMPLEX.width).toBe(37);
    expect(MALL_COMPLEX.depth).toBe(46);
    expect(MALL_COMPLEX.frontEdge - MALL_COMPLEX.backEdge).toBe(MALL_COMPLEX.depth);
  });

  it("reaches every ground floor stop from the forecourt", () => {
    for (const stop of mallStops.filter((item) => item.level === 0)) {
      expect(routeInMallComplex(0, MALL_COMPLEX.spawn, stop.point)?.at(-1), stop.label).toEqual(
        stop.point,
      );
    }
  });

  it("reaches every first floor stop from the escalator top landing", () => {
    const flight = mallEscalators[0]!;
    const top = mallEscalatorLanding(flight, 1);
    expect(canWalkInMallComplex(1, top)).toBe(true);
    for (const stop of mallStops.filter((item) => item.level === 1)) {
      expect(routeInMallComplex(1, top, stop.point)?.at(-1), stop.label).toEqual(stop.point);
    }
  });

  it("keeps the escalator landings walkable on both floors", () => {
    for (const flight of mallEscalators) {
      expect(canWalkInMallComplex(flight.from, mallEscalatorLanding(flight, flight.from))).toBe(
        true,
      );
      expect(canWalkInMallComplex(flight.to, mallEscalatorLanding(flight, flight.to))).toBe(true);
    }
  });

  it("seats one diner at every food court table side and the cinema has seats to sit in", () => {
    expect(mallDiningSeats).toHaveLength(18);
    for (const seat of [...mallDiningSeats, ...mallCinemaSeats]) {
      expect(canWalkInMallComplex(1, seat.point), seat.id).toBe(true);
    }
  });

  it("has a menu counter for every food place and an arcade cabinet for each play stop", () => {
    expect(mallFoodCounters.map((counter) => counter.place)).toEqual([
      "osun-mall-jollof-corner",
      "osun-mall-amala-bowl",
      "osun-mall-small-chops",
      "osun-mall-suya-grill",
      "osun-mall-juice-bar",
      "osun-mall-cafe",
    ]);
    for (const counter of mallFoodCounters) {
      expect(mallStopById[counter.stop].level).toBe(1);
    }
    for (const cabinet of mallArcadeCabinets) {
      expect(mallStopById[cabinet.stop].level).toBe(1);
    }
  });

  it("keeps the supermarket, pharmacy and cinema box office clear to reach", () => {
    expect(canWalkInMallComplex(0, mallStopById.supermarket.point)).toBe(true);
    expect(canWalkInMallComplex(0, mallStopById.pharmacy.point)).toBe(true);
    expect(canWalkInMallComplex(1, mallStopById["cinema-box-office"].point)).toBe(true);
  });

  it("keeps the building walls closed", () => {
    expect(canWalkInMallComplex(0, [0, MALL_COMPLEX.backEdge])).toBe(false);
    expect(canWalkInMallComplex(0, [MALL_COMPLEX.width, 0])).toBe(false);
  });
});
