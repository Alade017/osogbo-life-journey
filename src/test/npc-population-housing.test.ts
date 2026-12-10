import { describe, expect, it } from "vitest";
import { NPC_POPULATION } from "@/game/npc-population";
import { initialNpcBudget, npcEssentialReserve } from "@/game/npc-population-economy";
import {
  EMPTY_NPC_HOUSING_STATE,
  NPC_PURCHASABLE_HOUSE_TYPES,
  purchaseNpcHouse,
  type NpcHousePurchaseOffer,
} from "@/game/npc-population-housing";

const workers = NPC_POPULATION.filter((identity) =>
  identity.source === "generated" && identity.category === "worker",
);
const firstNpc = workers[0]!;
const secondNpc = workers[1]!;
const offer: NpcHousePurchaseOffer = {
  lotId: "district-lot-001",
  districtId: firstNpc.homeDistrictId!,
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

  it("purchases an explicitly priced property using household funds", () => {
    const firstBudget = {
      ...initialNpcBudget(firstNpc)!,
      cash: npcEssentialReserve() + 4_000,
      savings: 0,
    };
    const secondBudget = {
      ...initialNpcBudget(secondNpc)!,
      cash: npcEssentialReserve() + 2_000,
      savings: 4_000,
    };
    const result = purchaseNpcHouse(
      [firstBudget, secondBudget],
      [firstNpc.id, secondNpc.id],
      EMPTY_NPC_HOUSING_STATE,
      offer,
      "household-1",
      500,
    );
    expect(result.accepted).toBe(true);
    expect(result.property?.houseTypeId).toBe("duplex");
    expect(result.property?.ownerType).toBe("npc-household");
    expect(result.budgets.reduce((sum, budget) => sum + budget.cash, 0))
      .toBe(npcEssentialReserve() * 2);
    expect(result.budgets.reduce((sum, budget) => sum + budget.savings, 0)).toBe(0);
    expect(result.budgets.reduce((sum, budget) => sum + budget.expenses, 0))
      .toBe(firstBudget.expenses + secondBudget.expenses + offer.purchasePriceMinor!);
    expect(result.housing.ownedProperties).toHaveLength(1);
  });

  it("does not infer a purchase price from weekly rent", () => {
    const budget = initialNpcBudget(firstNpc)!;
    const result = purchaseNpcHouse(
      [budget], [firstNpc.id], EMPTY_NPC_HOUSING_STATE,
      { ...offer, purchasePriceMinor: null }, "household-1", 500,
    );
    expect(result.accepted).toBe(false);
    expect(result.reason).toBe("unpriced-property");
    expect(result.budgets[0]).toBe(budget);
  });

  it("preserves every member's essential cash and rejects insufficient funds", () => {
    const budget = {
      ...initialNpcBudget(firstNpc)!,
      cash: npcEssentialReserve(),
      savings: 0,
    };
    const result = purchaseNpcHouse(
      [budget], [firstNpc.id], EMPTY_NPC_HOUSING_STATE, offer, "household-1", 500,
    );
    expect(result.accepted).toBe(false);
    expect(result.reason).toBe("insufficient-funds");
    expect(result.budgets[0]).toBe(budget);
  });

  it("rejects unavailable lots and duplicate property/household ownership", () => {
    const budget = {
      ...initialNpcBudget(firstNpc)!,
      cash: 100_000,
      savings: 100_000,
    };
    const unavailable = purchaseNpcHouse(
      [budget], [firstNpc.id], EMPTY_NPC_HOUSING_STATE,
      { ...offer, available: false }, "household-1", 500,
    );
    expect(unavailable.reason).toBe("unavailable-property");

    const first = purchaseNpcHouse(
      [budget], [firstNpc.id], EMPTY_NPC_HOUSING_STATE, offer, "household-1", 500,
    );
    expect(first.accepted).toBe(true);
    expect(purchaseNpcHouse(
      [budget], [firstNpc.id], first.housing, offer, "household-2", 501,
    ).reason).toBe("property-already-owned");
    expect(purchaseNpcHouse(
      [budget], [firstNpc.id], first.housing, { ...offer, lotId: "lot-2" }, "household-1", 501,
    ).reason).toBe("household-already-owns-property");
  });

  it("rejects budgets that do not belong to the purchasing household", () => {
    const budget = initialNpcBudget(firstNpc)!;
    const result = purchaseNpcHouse(
      [budget], [secondNpc.id], EMPTY_NPC_HOUSING_STATE, offer, "household-1", 500,
    );
    expect(result.reason).toBe("invalid-owner");
  });
});
