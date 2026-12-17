import { describe, expect, it } from "vitest";
import { HOUSE_ROOM_SIZE } from "@/components/game/housing/house-room-contract";
import {
  RESIDENTIAL_COMPOUND,
  residentialHomePresentation,
  compoundFeatures,
} from "@/game/residential-compound";
import { residentialCompoundNavigation, RESIDENTIAL_COMPOUND_SPAWN } from "@/game/residential-compound-navigation";

describe("player residential compound layout", () => {
  it("sizes the private frontage from each rented house type", () => {
    for (const houseTypeId of ["single-room", "studio-flat", "mini-flat", "bungalow", "duplex"]) {
      const home = residentialHomePresentation(houseTypeId);
      expect(home).not.toBeNull();
      expect(home?.width).toBe(HOUSE_ROOM_SIZE[houseTypeId]?.[0]);
      expect(home?.depth).toBe(HOUSE_ROOM_SIZE[houseTypeId]?.[1]);
    }
  });

  it("keeps the largest authored house inside the redesigned compound footprint", () => {
    const largestWidth = Math.max(...Object.values(HOUSE_ROOM_SIZE).map(([width]) => width));
    const largestDepth = Math.max(...Object.values(HOUSE_ROOM_SIZE).map(([, depth]) => depth));
    expect(RESIDENTIAL_COMPOUND.width).toBeGreaterThan(largestWidth + 2);
    expect(RESIDENTIAL_COMPOUND.depth).toBeGreaterThan(largestDepth + 2);
  });

  it("places the private entrance according to the rented house depth", () => {
    const single = compoundFeatures(false, "single-room").find((feature) => feature.id === "home-entry");
    const duplex = compoundFeatures(false, "duplex").find((feature) => feature.id === "home-entry");
    expect(single?.z).toBeCloseTo(-4 + HOUSE_ROOM_SIZE["single-room"]![1] / 2 + 0.2);
    expect(duplex?.z).toBeCloseTo(-4 + HOUSE_ROOM_SIZE.duplex[1] / 2 + 0.2);
  });

  it("keeps the player spawn walkable for each house type", () => {
    for (const houseTypeId of ["single-room", "studio-flat", "mini-flat", "bungalow", "duplex"]) {
      const navigation = residentialCompoundNavigation(houseTypeId);
      expect(navigation.canWalk(RESIDENTIAL_COMPOUND_SPAWN)).toBe(true);
    }
  });
});
