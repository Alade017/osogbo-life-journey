import { describe, expect, it } from "vitest";
import { NPC_POPULATION } from "@/game/npc-population";
import { initialNpcBudget, npcEssentialReserve } from "@/game/npc-population-economy";
import {
  EMPTY_NPC_HOUSING_STATE,
  NPC_PURCHASABLE_HOUSE_TYPES,
  purchaseNpcHouse,
  sellNpcHouse,
  type NpcHousePurchaseOffer,
} from "@/game/npc-population-housing";

const npc = NPC_POPULATION.find((identity) =>
  identity.source === "generated" && identity.category === "worker",
)!;
const initialBudget = initialNpcBudget(npc)!;
const offer: NpcHousePurchaseOffer = {
  lotId: "district-lot-001",
  districtId: npc.homeDistrictId!,
  houseTypeId: "duplex",
  purchasePriceMinor: 10_000,
  available: true,
};

describe("NPC-owned housing", () => {
  it("supports the five existing physical house types, not shared-room rental", () => {
    expect(NPC_PURCHASABLE_HOUSE_TYPES).toEqual([
      "single-room", "studio-flat", "mini-flat", "bungalow", "duplex",
    ]);
  });

  it("purchases only an explicitly priced, available NPC property", () => {
    const budget = {
      ...initialBudget,
      cash: npcEssentialReserve() + 4_000,
      savings: 8_000,
    };
    const result = purchaseNpcHouse(budget, EMPTY_NPC_HOUSING_STATE, offer, "household-1", 500);
    expect(result.accepted).toBe(true);
    expect(result.property?.houseTypeId).toBe("duplex");
    expect(result.property?.ownerType).toBe("npc-household");
    expect(result.budget.cash).toBe(npcEssentialReserve());
    expect(result.budget.savings).toBe(2_000);
    expect(result.budget.expenses).toBe(budget.expenses + offer.purchasePriceMinor!);
    expect(result.housing.ownedProperties).toHaveLength(1);
  });

  it("does not infer a purchase price from weekly rent", () => {
    const result = purchaseNpcHouse(
      initialBudget,
      EMPTY_NPC_HOUSING_STATE,
      { ...offer, purchasePriceMinor: null },
      "household-1",
      500,
    );
    expect(result.accepted).toBe(false);
    expect(result.reason).toBe("unpriced-property");
    expect(result.budget).toBe(initialBudget);
  });

  it("preserves essential cash and rejects insufficient funds", () => {
    const budget = { ...initialBudget, cash: npcEssentialReserve(), savings: 0 };
    const result = purchaseNpcHouse(budget, EMPTY_NPC_HOUSING_STATE, offer, "household-1", 500);
    expect(result.accepted).toBe(false);
    expect(result.reason).toBe("insufficient-funds");
    expect(result.budget).toBe(budget);
  });

  it("rejects unavailable lots and duplicate property/household ownership", () => {
    const unavailable = purchaseNpcHouse(
      initialBudget, EMPTY_NPC_HOUSING_STATE, { ...offer, available: false }, "household-1", 500,
    );
    expect(unavailable.reason).toBe("unavailable-property");

    const budget = { ...initialBudget, cash: 100_000, savings: 100_000 };
    const first = purchaseNpcHouse(budget, EMPTY_NPC_HOUSING_STATE, offer, "household-1", 500);
    expect(first.accepted).toBe(true);
    expect(purchaseNpcHouse(budget, first.housing, offer, "household-2", 501).reason)
      .toBe("property-already-owned");
    expect(purchaseNpcHouse(budget, first.housing, { ...offer, lotId: "lot-2" }, "household-1", 501).reason)
      .toBe("household-already-owns-property");
  });

  it("does not allow an NPC house sale operation", () => {
    expect(sellNpcHouse).toThrow("NPC-owned houses cannot be sold.");
  });
});
