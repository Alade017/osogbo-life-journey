import { describe, expect, it } from "vitest";
import { ojaObaGroceryShopSlug } from "@/game/npc-population-grocery";
import { ojaObaSectors, ojaObaStalls } from "@/game/oja-oba-market";

describe("Oja-Oba grocery storefront binding", () => {
  it("maps only real food stalls to their existing shop identifiers", () => {
    for (const stall of ojaObaStalls) {
      expect(ojaObaGroceryShopSlug(stall.id)).toBe(
        stall.sector === "produce" || stall.sector === "staples"
          ? ojaObaSectors[stall.sector].shopSlug : null,
      );
    }
    expect(ojaObaGroceryShopSlug("unregistered-stall")).toBeNull();
  });
});
