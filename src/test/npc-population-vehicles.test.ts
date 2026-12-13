import { describe, expect, it } from "vitest";
import { NPC_POPULATION } from "@/game/npc-population";
import {
  initialNpcBudget,
  npcEssentialReserve,
} from "@/game/npc-population-economy";
import {
  isNpcPrimeRideOfferAffordable,
  purchaseNpcPrimeRideVehicle,
} from "@/game/npc-population-vehicles";
import { populationPrimeRideDestination } from "@/game/npc-population-movement";

const npc = NPC_POPULATION.find((entry) => entry.source === "generated")!;
const budget = initialNpcBudget(npc)!;
const offer = {
  model_id: "civic-1998",
  name: "Honda Civic",
  price: 1_000,
  is_active: true,
} as const;
const transaction = { id: "npc-car-purchase-1", minute: 480 } as const;

describe("NPC PrimeRide vehicle purchases", () => {
  it("uses the active PrimeRide catalogue and authored dealership location for purchase planning", () => {
    expect(isNpcPrimeRideOfferAffordable(budget, offer)).toBe(true);
    expect(
      isNpcPrimeRideOfferAffordable(
        { ...budget, cash: npcEssentialReserve() + offer.price - 1 },
        offer,
      ),
    ).toBe(false);
    expect(
      isNpcPrimeRideOfferAffordable(budget, { ...offer, model_id: "korope" }),
    ).toBe(false);
    expect(populationPrimeRideDestination(() => true)).toMatchObject({
      kind: "venue",
      locationSlug: "car-dealership",
    });
    expect(populationPrimeRideDestination(() => false)).toBeNull();
  });

  it("debits simulated cash and returns a separate NPC ownership record", () => {
    const result = purchaseNpcPrimeRideVehicle(npc, budget, offer, transaction);

    expect(result.accepted).toBe(true);
    if (!result.accepted) return;
    expect(result.budget.cash).toBe(budget.cash - offer.price);
    expect(result.budget.expenses).toBe(budget.expenses + offer.price);
    expect(result.vehicle).toMatchObject({
      id: transaction.id,
      npcId: npc.id,
      modelId: offer.model_id,
      pricePaid: offer.price,
      purchasedAtMinute: transaction.minute,
    });
    expect(budget.cash).not.toBe(result.budget.cash);
  });

  it("can use savings while retaining the full essential cash reserve", () => {
    const reserve = npcEssentialReserve();
    const funded = { ...budget, cash: reserve, savings: offer.price };
    expect(isNpcPrimeRideOfferAffordable(funded, offer)).toBe(true);
    const result = purchaseNpcPrimeRideVehicle(npc, funded, offer, transaction);
    expect(result.accepted).toBe(true);
    if (!result.accepted) return;
    expect(result.budget.cash).toBe(reserve);
    expect(result.budget.savings).toBe(0);
  });

  it("rejects inactive offers and vehicles outside PrimeRide's car catalogue", () => {
    expect(
      purchaseNpcPrimeRideVehicle(npc, budget, { ...offer, is_active: false }, transaction)
        .accepted,
    ).toBe(false);
    expect(
      purchaseNpcPrimeRideVehicle(
        npc,
        budget,
        { ...offer, model_id: "korope" },
        transaction,
      ).accepted,
    ).toBe(false);
  });

  it("protects essential cash and rejects purchases the NPC cannot afford", () => {
    const reserve = npcEssentialReserve();
    expect(
      purchaseNpcPrimeRideVehicle(
        npc,
        { ...budget, cash: offer.price + reserve - 1 },
        offer,
        transaction,
      ),
    ).toMatchObject({ accepted: false, reason: "protect-essential-funds" });
    expect(
      purchaseNpcPrimeRideVehicle(
        npc,
        { ...budget, cash: offer.price - 1 },
        offer,
        transaction,
      ),
    ).toMatchObject({ accepted: false, reason: "insufficient-funds" });
  });

  it("rejects authored NPCs, invalid prices and repeated transactions", () => {
    expect(
      purchaseNpcPrimeRideVehicle(
        NPC_POPULATION.find((entry) => entry.source !== "generated")!,
        budget,
        offer,
        transaction,
      ),
    ).toMatchObject({ accepted: false, reason: "invalid-npc" });
    expect(
      purchaseNpcPrimeRideVehicle(
        npc,
        budget,
        { ...offer, price: 0 },
        transaction,
      ),
    ).toMatchObject({ accepted: false, reason: "invalid-price" });

    const first = purchaseNpcPrimeRideVehicle(npc, budget, offer, transaction);
    if (!first.accepted) throw new Error("Expected first purchase to succeed");
    expect(
      purchaseNpcPrimeRideVehicle(npc, first.budget, offer, transaction),
    ).toMatchObject({ accepted: false, reason: "duplicate-or-stale-transaction" });
  });
});
