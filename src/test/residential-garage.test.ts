import { describe, expect, it } from "vitest";
import dimensionsData from "@/data/showroom-vehicle-dimensions.json";
import { getShowroomModels } from "@/data/showroom-models";
import { RESIDENTIAL_GARAGE, compoundFeatures } from "@/game/residential-compound";
import {
  residentialCompoundNavigation,
  RESIDENTIAL_COMPOUND_SPAWN,
} from "@/game/residential-compound-navigation";

const g = RESIDENTIAL_GARAGE;
const showroomModelIds = () => getShowroomModels("car-dealership").map((model) => model.id);
const overlaps = (a: { x: number; z: number; width: number; depth: number }, b: typeof a) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 && Math.abs(a.z - b.z) < (a.depth + b.depth) / 2;

describe("compound garage", () => {
  it("is a compound feature that can be selected", () => {
    expect(compoundFeatures(false).map((feature) => feature.id)).toContain("garage");
  });

  it("sits outside the player's home footprint", () => {
    const home = { x: 0, z: -5, width: 6.2, depth: 4.2 };
    expect(overlaps({ x: g.x, z: g.z, width: g.width, depth: g.depth }, home)).toBe(false);
  });

  it("is reachable from the spawn point and can be approached", () => {
    const navigation = residentialCompoundNavigation();
    const route = navigation.approach(RESIDENTIAL_COMPOUND_SPAWN, "garage");
    expect(route).not.toBeNull();
    expect(route!.every(navigation.canWalk)).toBe(true);
  });

  it("keeps the garage interior out of walking routes", () => {
    const navigation = residentialCompoundNavigation();
    expect(navigation.canWalk([g.x, g.z])).toBe(false);
  });
});

describe("garage sized from the car models", () => {
  it("fits every measured car with clearance and no scaling", () => {
    const sizes = Object.values(dimensionsData) as {
      length: number;
      width: number;
      height: number;
    }[];
    for (const car of sizes) {
      expect(RESIDENTIAL_GARAGE.width).toBeGreaterThanOrEqual(car.length);
      expect(RESIDENTIAL_GARAGE.depth).toBeGreaterThanOrEqual(car.width);
      expect(RESIDENTIAL_GARAGE.height).toBeGreaterThanOrEqual(car.height);
    }
  });

  it("has measured dimensions for every car on sale", () => {
    const measured = Object.keys(dimensionsData);
    for (const id of showroomModelIds()) expect(measured).toContain(id);
  });
});
