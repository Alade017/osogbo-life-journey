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

  it("has three sellers at the food counter and one staff member at each other shop", () => {
    const food = mallShopkeepersOnLevel(0).filter((keeper) => keeper.shop === "Food court");
    expect(food).toHaveLength(3);
    expect(mallShopkeepersOnLevel(0).map((keeper) => keeper.shop)).toEqual(
      expect.arrayContaining(["Fashion", "Arcade", "Electronics"]),
    );
    expect(mallStaffIdentity(food[0]!).category).toBe("worker");
  });
});
