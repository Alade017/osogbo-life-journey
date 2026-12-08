import { mallStopById, canWalkInMallComplex } from "@/game/osun-mall-complex";
import { MALL_GROCERY_STOP, MALL_GROCERY_CHECKOUT_LEG } from "@/game/npc-population-grocery-venues";
import { describe, it, expect } from "vitest";
import { mallGroceryLegs, fishGroceryLegs } from "@/game/npc-population-grocery-venues";
import { MALL_ENTRANCE, MALL_TILL_QUEUE } from "@/game/osun-mall-layout";
import { FISH_MARKET, fishMarketFixtures } from "@/game/fish-market-lot";
describe("grocery venue access", () => {
  it("uses the current mall stop on the retail floor and returns through the escalator", () => {
    const legs = mallGroceryLegs()!;
    expect(legs[MALL_GROCERY_CHECKOUT_LEG]?.target).toEqual(MALL_GROCERY_STOP);
    expect(legs[MALL_GROCERY_CHECKOUT_LEG]?.level).toBe(1);
    expect(legs.at(-1)?.target).toEqual(mallStopById.entrance.point);
    expect(legs.some((leg) => leg.level === 1) && legs.some((leg) => leg.level === 0)).toBe(true);
    expect(canWalkInMallComplex(1, MALL_GROCERY_STOP)).toBe(true);
  });
  it("requires actual fish counter and weighing routes with both door crossings", () => {
    for (const counter of ["fresh", "smoked"] as const) {
      const legs = fishGroceryLegs(counter);
      expect(legs?.[2]?.target).toEqual(fishMarketFixtures.find((f) => f.id === counter)?.approach);
      expect(legs?.filter((l) => l.kind === "door").length).toBe(2);
      expect(legs?.at(-1)?.target).toEqual(FISH_MARKET.spawn);
    }
  });
});
