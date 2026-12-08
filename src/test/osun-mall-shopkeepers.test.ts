import { describe, expect, it } from "vitest";
import { canWalkInMallComplex } from "@/game/osun-mall-complex";
import {
  MALL_SHOPKEEPERS,
  mallShopkeepersOnLevel,
  shopkeeperPosition,
} from "@/game/osun-mall-shopkeepers";

describe("osun mall shopkeepers", () => {
  it("staffs each shop on a walkable spot of the ground floor", () => {
    for (const keeper of MALL_SHOPKEEPERS) {
      const at = shopkeeperPosition(keeper);
      expect(canWalkInMallComplex(keeper.level, at)).toBe(true);
      expect(Math.hypot(at[0] - keeper.at[0], at[1] - keeper.at[1])).toBeLessThanOrEqual(2);
    }
  });

  it("staffs the food court, cinema and arcade on the first floor", () => {
    const shops = mallShopkeepersOnLevel(1).map((keeper) => keeper.shop);
    expect(shops).toEqual(expect.arrayContaining(["Cinema", "Arcade", "Jollof Corner"]));
  });

  it("staffs the supermarket, pharmacy and electronics on the ground floor", () => {
    const shops = mallShopkeepersOnLevel(0).map((keeper) => keeper.shop);
    expect([...shops].sort()).toEqual(["Electronics", "Pharmacy", "Supermarket"]);
  });
});
