import { describe, expect, it } from "vitest";
import {
  FISH_MARKET,
  fishMarketFixtures,
  fishMarketPlanters,
  fishMarketRoute,
} from "@/game/fish-market-lot";
import { getLocationVenueDesign, isTradingOpen } from "@/lib/location-venue-designs";

describe("Fish Market lot", () => {
  it("connects the courtyard to the entrance while routing around planters", () => {
    expect(fishMarketRoute(FISH_MARKET.spawn, FISH_MARKET.porch, false)).not.toBeNull();
    for (const item of fishMarketPlanters)
      expect(fishMarketRoute(FISH_MARKET.spawn, [item.x, item.z], false)).toBeNull();
  });
  it("has reachable market displays and wash-down access with a separate staff area", () => {
    for (const item of fishMarketFixtures) {
      expect(fishMarketRoute(FISH_MARKET.hall, item.approach, true)?.at(-1), item.label).toEqual(
        item.approach,
      );
      expect(fishMarketRoute(item.approach, FISH_MARKET.hall, true)).not.toBeNull();
      expect(fishMarketRoute(FISH_MARKET.hall, [item.x, item.z], true)).toBeNull();
    }
    expect(fishMarketRoute(FISH_MARKET.hall, [0, -4.5], true)).toBeNull();
  });
  it("uses the configured 7 AM to 7 PM trading window", () => {
    const hours = getLocationVenueDesign("fish-market", "Fish Market").environment?.trading;
    expect(isTradingOpen(6.99, hours)).toBe(false);
    expect(isTradingOpen(7, hours)).toBe(true);
    expect(isTradingOpen(18.99, hours)).toBe(true);
    expect(isTradingOpen(19, hours)).toBe(false);
  });
});
