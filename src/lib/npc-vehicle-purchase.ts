import { getShowroomModels } from "@/data/showroom-models";
import type { NpcVehicleOwnershipRecord } from "@/lib/npc-vehicle-ownership";

const PRIME_RIDE_MODEL_IDS = new Set(
  getShowroomModels("car-dealership").map((model) => model.id),
);

export type NpcVehiclePurchaseInput = {
  npcId: string;
  modelId: string;
  availableFunds: number;
  vehiclePrice: number;
  /** Optional minimum cash the NPC must retain after the purchase. */
  minimumRemainingFunds?: number;
  /** Ownership supplied by the authoritative economy/ownership layer. */
  ownedVehicles: readonly Pick<NpcVehicleOwnershipRecord, "modelId">[];
};

export type NpcVehiclePurchaseDecision =
  | { eligible: true; modelId: string; remainingFunds: number }
  | {
      eligible: false;
      reason:
        | "invalid-npc"
        | "unknown-primeride-model"
        | "invalid-finances"
        | "invalid-reserve"
        | "insufficient-funds";
    };

/**
 * Evaluates whether an NPC could afford a PrimeRide vehicle.
 *
 * This is a pure preview/decision function. It does not debit funds, create
 * ownership, or authorize spawning. Those actions require a server-owned
 * economy and ownership transaction.
 */
export function evaluateNpcVehiclePurchase(
  input: NpcVehiclePurchaseInput,
): NpcVehiclePurchaseDecision {
  if (!input.npcId.trim()) return { eligible: false, reason: "invalid-npc" };

  if (!PRIME_RIDE_MODEL_IDS.has(input.modelId)) {
    return { eligible: false, reason: "unknown-primeride-model" };
  }

  if (
    !Number.isFinite(input.availableFunds) ||
    input.availableFunds < 0 ||
    !Number.isFinite(input.vehiclePrice) ||
    input.vehiclePrice <= 0
  ) {
    return { eligible: false, reason: "invalid-finances" };
  }

  const reserve = input.minimumRemainingFunds ?? 0;
  if (!Number.isFinite(reserve) || reserve < 0) {
    return { eligible: false, reason: "invalid-reserve" };
  }

  const remainingFunds = input.availableFunds - input.vehiclePrice;
  if (remainingFunds < reserve) {
    return { eligible: false, reason: "insufficient-funds" };
  }

  return {
    eligible: true,
    modelId: input.modelId,
    remainingFunds,
  };
}
