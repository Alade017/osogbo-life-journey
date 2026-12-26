import { describe, expect, it } from "vitest";
import { canWalkInMallComplex, type MallLevel } from "@/game/osun-mall-complex";
import {
  MALL_CROWD_COUNT,
  mallCrowdIdentity,
  randomMallSpot,
  seededRandom,
} from "@/game/osun-mall-crowd";
import { mallShopkeepersOnLevel, mallStaffIdentity } from "@/game/osun-mall-shopkeepers";

describe("osun mall shoppers", () => {
  it("picks only walkable spots on the ground floor", () => {
    const level: MallLevel = 0;
    const random = seededRandom(7);
    for (let i = 0; i < 40; i++) {
      const spot = randomMallSpot(level, random);
      expect(spot).not.toBeNull();
      expect(canWalkInMallComplex(level, spot!)).toBe(true);
    }
  });

  it("repeats the same wandering for the same seed", () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("gives every shopper a resident identity that uses the player rig", () => {
    const shopper = mallCrowdIdentity(0, 0);
    expect(shopper.source).toBe("generated");
    expect(MALL_CROWD_COUNT[0]).toBeGreaterThan(0);
  });

  it("has a seller at every food counter and staff at the cinema, arcade and retail shops", () => {
    const first = mallShopkeepersOnLevel(1).map((keeper) => keeper.shop);
    expect(first).toEqual(
      expect.arrayContaining([
        "Jollof Corner",
        "Amala Bowl",
        "Small Chops",
        "Suya Grill",
        "Juice Bar",
        "Canopy Cup Cafe",
        "Cinema",
        "Arcade",
      ]),
    );
    const ground = mallShopkeepersOnLevel(0).map((keeper) => keeper.shop);
    expect(ground).toEqual(expect.arrayContaining(["Supermarket", "Pharmacy", "Electronics"]));
    expect(mallStaffIdentity(mallShopkeepersOnLevel(0)[0]!).category).toBe("worker");
  });
});
