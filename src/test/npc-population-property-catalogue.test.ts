import { describe, expect, it } from "vitest";
import { OKE_FIA_AREA } from "@/game/neighborhood-model";
import {
  isNpcResidentialInventoryRecord,
  npcHousePurchaseOffers,
  npcResidentialInventoryFromNeighborhoodAreas,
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

  it("accepts the NPC-only generic residence template", () => {
    expect(isNpcResidentialInventoryRecord({
      lotId: "npc-lot", districtId: "oke-fia", houseTypeId: "npc-standard",
      purchasePriceMinor: 120_000, available: true,
    })).toBe(true);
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

  it("reads only explicit NPC property metadata from eligible neighborhood compounds", () => {
    const records = npcResidentialInventoryFromNeighborhoodAreas([{
      districtId: "oke-baale",
      area: {
        slug: "oke-baale-residential", name: "Oke-Baale", objects: [], style: {
          ground: 0, grid: 0, road: 0, paving: 0, marking: 0,
          verticalRoad: { x: 0, width: 0 }, horizontalRoad: { y: 0, height: 0 },
        },
        obstacles: [
          { id: "typed-duplex", kind: "compound", residentialOwnership: "assignable",
            x: 1, y: 1, width: 20, height: 20,
            npcResidentialProperty: { houseTypeId: "duplex", purchasePriceMinor: 900_000, available: true } },
          { id: "generic-compound", kind: "compound", residentialOwnership: "assignable",
            x: 2, y: 2, width: 20, height: 20 },
          { id: "protected-house", kind: "compound", residentialOwnership: "protected",
            x: 3, y: 3, width: 20, height: 20,
            npcResidentialProperty: { houseTypeId: "bungalow", purchasePriceMinor: 500_000, available: true } },
        ],
      },
    }], 1);
    expect(records).toEqual([{
      lotId: "neighborhood-residence:oke-baale-residential:typed-duplex",
      districtId: "oke-baale", houseTypeId: "npc-standard",
      purchasePriceMinor: 900_000, available: true,
    }]);
  });

  it("offers Oke-Fia plots using the compact generic NPC residence rather than duplex dimensions", () => {
    const records = npcResidentialInventoryFromNeighborhoodAreas([
      { districtId: "oke-fia", area: OKE_FIA_AREA },
    ], 0.0375);
    expect(records).toHaveLength(15);
    expect(records.every((record) => record.houseTypeId === "npc-standard")).toBe(true);
    expect(npcHousePurchaseOffers(records)).toHaveLength(15);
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
