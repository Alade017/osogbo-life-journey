import { describe, expect, it } from "vitest";
import { fuelMartVisitLegs } from "@/game/npc-population-fuel-mart";
import { FUEL_AND_GO, martFixtures } from "@/game/fuel-and-go-lot";

describe("Fuel & Go round trip", () => {
  it("includes both doorway crossings, checkout and return to the authored spawn", () => {
    const legs = fuelMartVisitLegs();
    expect(legs).not.toBeNull();
    expect(legs?.filter((leg) => leg.kind === "door").map((leg) => leg.target)).toEqual([FUEL_AND_GO.shop,FUEL_AND_GO.porch]);
    expect(legs?.[3]?.target).toEqual(martFixtures.find((item) => item.id === "checkout")?.approach);
    expect(legs?.at(-1)?.target).toEqual(FUEL_AND_GO.spawn);
  });
});
