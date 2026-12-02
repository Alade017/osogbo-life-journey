import { describe, expect, it } from "vitest";
import { RESIDENTIAL_GARAGE, compoundFeatures } from "@/game/residential-compound";
import {
  residentialCompoundNavigation,
  RESIDENTIAL_COMPOUND_SPAWN,
} from "@/game/residential-compound-navigation";

const g = RESIDENTIAL_GARAGE;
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
