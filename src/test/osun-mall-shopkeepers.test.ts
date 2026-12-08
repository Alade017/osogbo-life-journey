import { describe, expect, it } from "vitest";
import { canWalkInMallComplex } from "@/game/osun-mall-complex";
import {
  MALL_SHOPKEEPERS,
  mallShopkeepersOnLevel,
  shopkeeperPosition,
} from "@/game/osun-mall-shopkeepers";

describe("osun mall shopkeepers", () => {
  it("staffs each shop on a walkable spot of its own floor", () => {
    for (const keeper of MALL_SHOPKEEPERS) {
      const at = shopkeeperPosition(keeper);
      expect(canWalkInMallComplex(keeper.level, at)).toBe(true);
      expect(Math.hypot(at[0] - keeper.at[0], at[1] - keeper.at[1])).toBeLessThanOrEqual(2);
    }
  });

  it("covers the restaurant, arcade and fashion shops on the food court floor", () => {
    const shops = mallShopkeepersOnLevel(3).map((keeper) => keeper.shop);
    expect([...new Set(shops)].sort()).toEqual(["Arcade", "Fashion", "Food court"]);
  });

  it("has an electronics shopkeeper on the main retail floor", () => {
    expect(mallShopkeepersOnLevel(1).map((keeper) => keeper.shop)).toEqual(["Electronics"]);
  });
});
