import { describe, expect, it } from "vitest";
import {
  isNpcResidentialInventoryRecord,
  npcHousePurchaseOffers,
} from "@/game/npc-population-property-catalogue";

describe("NPC residential property catalogue", () => {
  it("accepts explicit records for all five existing physical house types", () => {
    const types = ["single-room", "studio-flat", "mini-flat", "bungalow", "duplex"] as const;
    const offers = npcHousePurchaseOffers(types.map((houseTypeId) => ({
      lotId: `lot-${houseTypeId}`,
      districtId: "oke-baale",
      houseTypeId,
      purchasePriceMinor: 50_000,
      available: true,
    })));
    expect(offers.map((offer) => offer.houseTypeId)).toEqual(types);
  });

  it("keeps an explicit unknown price unavailable for purchase rather than inventing one", () => {
    const [offer] = npcHousePurchaseOffers([{
      lotId: "unpriced-lot",
      districtId: "oke-baale",
      houseTypeId: "bungalow",
      purchasePriceMinor: null,
      available: true,
    }]);
    expect(offer?.purchasePriceMinor).toBeNull();
  });

  it("rejects unknown house types, malformed prices and missing identifiers", () => {
    expect(isNpcResidentialInventoryRecord({
      lotId: "lot-1", districtId: "oke-baale", houseTypeId: "shared-room",
      purchasePriceMinor: 100, available: true,
    })).toBe(false);
    expect(isNpcResidentialInventoryRecord({
      lotId: "lot-1", districtId: "oke-baale", houseTypeId: "duplex",
      purchasePriceMinor: 0, available: true,
    })).toBe(false);
    expect(isNpcResidentialInventoryRecord({
      lotId: "", districtId: "oke-baale", houseTypeId: "duplex",
      purchasePriceMinor: 100, available: true,
    })).toBe(false);
  });

  it("deduplicates lot IDs and returns deterministic district/lot order", () => {
    const offers = npcHousePurchaseOffers([
      { lotId: "z-lot", districtId: "oke-baale", houseTypeId: "duplex", purchasePriceMinor: 100, available: true },
      { lotId: "a-lot", districtId: "olaiya", houseTypeId: "single-room", purchasePriceMinor: 50, available: true },
      { lotId: "z-lot", districtId: "oke-baale", houseTypeId: "bungalow", purchasePriceMinor: 80, available: true },
    ]);
    expect(offers.map((offer) => offer.lotId)).toEqual(["a-lot", "z-lot"]);
    expect(offers[1]?.houseTypeId).toBe("duplex");
  });
});
