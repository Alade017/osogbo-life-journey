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
  it("picks only walkable spots on each floor", () => {
    for (const level of [0, 1, 2, 3] as MallLevel[]) {
      const random = seededRandom(7 + level);
      for (let i = 0; i < 20; i++) {
        const spot = randomMallSpot(level, random);
        expect(spot).not.toBeNull();
        expect(canWalkInMallComplex(level, spot!)).toBe(true);
      }
    }
  });

  it("repeats the same wandering for the same seed", () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("gives every shopper a resident identity that uses the player rig", () => {
    const shopper = mallCrowdIdentity(3, 0);
    expect(shopper.source).toBe("generated");
    expect(MALL_CROWD_COUNT[3]).toBeGreaterThan(0);
  });

  it("has three sellers at the food counter and one staff member at each other shop", () => {
    const food = mallShopkeepersOnLevel(3).filter((keeper) => keeper.shop === "Food court");
    expect(food).toHaveLength(3);
    expect(mallShopkeepersOnLevel(1).map((keeper) => keeper.shop)).toEqual(["Electronics"]);
    expect(mallStaffIdentity(food[0]!).category).toBe("worker");
  });
});
