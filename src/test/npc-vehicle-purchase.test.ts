import { describe, expect, it } from "vitest";
import { getShowroomModels } from "@/data/showroom-models";
import { evaluateNpcVehiclePurchase } from "@/lib/npc-vehicle-purchase";

describe("NPC PrimeRide purchase eligibility preview", () => {
  const modelId = getShowroomModels("car-dealership")[0]!.id;

  it("allows an affordable purchase while retaining the requested reserve", () => {
    expect(
      evaluateNpcVehiclePurchase({
        npcId: "npc-adeola",
        modelId,
        availableFunds: 5_000_000,
        vehiclePrice: 3_000_000,
        minimumRemainingFunds: 1_000_000,
      }),
    ).toEqual({ eligible: true, modelId, remainingFunds: 2_000_000 });
  });

  it("rejects a purchase that would breach the NPC's cash reserve", () => {
    expect(
      evaluateNpcVehiclePurchase({
        npcId: "npc-adeola",
        modelId,
        availableFunds: 3_500_000,
        vehiclePrice: 3_000_000,
        minimumRemainingFunds: 1_000_000,
      }),
    ).toEqual({ eligible: false, reason: "insufficient-funds" });
  });

  it("rejects commercial and service fleet IDs as PrimeRide purchases", () => {
    expect(
      evaluateNpcVehiclePurchase({
        npcId: "npc-tunde",
        modelId: "korope",
        availableFunds: 100_000_000,
        vehiclePrice: 1,
      }),
    ).toEqual({ eligible: false, reason: "unknown-primeride-model" });
  });

  it("rejects invalid finance values and missing NPC identity", () => {
    expect(
      evaluateNpcVehiclePurchase({
        npcId: " ",
        modelId,
        availableFunds: 100,
        vehiclePrice: 10,
      }),
    ).toEqual({ eligible: false, reason: "invalid-npc" });

    expect(
      evaluateNpcVehiclePurchase({
        npcId: "npc-adeola",
        modelId,
        availableFunds: Number.NaN,
        vehiclePrice: 10,
      }),
    ).toEqual({ eligible: false, reason: "invalid-finances" });
  });

  it("does not mutate the supplied finance inputs", () => {
    const input = {
      npcId: "npc-adeola",
      modelId,
      availableFunds: 100,
      vehiclePrice: 10,
    };
    const before = { ...input };

    evaluateNpcVehiclePurchase(input);

    expect(input).toEqual(before);
  });
});
