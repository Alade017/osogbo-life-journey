import { getShowroomModels } from "@/data/showroom-models";
import type { NpcBudget } from "./npc-population-economy";
import { npcEssentialReserve } from "./npc-population-economy";
import type { PopulationIdentity } from "./npc-population";

const PRIME_RIDE_MODEL_IDS = new Set(
  getShowroomModels("car-dealership").map((model) => model.id),
);

/** Active catalogue data supplied by the PrimeRide dealership query. */
export type NpcPrimeRideOffer = Readonly<{
  model_id: string;
  name: string;
  price: number;
  is_active: boolean;
}>;

/**
 * A vehicle acquired by the local NPC population simulation.
 *
 * This is not a database ownership row and must not be used as proof for
 * server-authoritative world spawning. Persistence and spawn authorization
 * require a dedicated NPC ownership service.
 */
export type SimulatedNpcVehicle = Readonly<{
  id: string;
  npcId: string;
  modelId: string;
  name: string;
  pricePaid: number;
  purchasedAtMinute: number;
}>;

export type NpcVehiclePurchaseResult =
  | {
      accepted: true;
      budget: NpcBudget;
      vehicle: SimulatedNpcVehicle;
      reason: null;
    }
  | {
      accepted: false;
      budget: NpcBudget;
      vehicle: null;
      reason:
        | "invalid-npc"
        | "invalid-budget"
        | "invalid-transaction"
        | "duplicate-or-stale-transaction"
        | "offer-unavailable"
        | "invalid-price"
        | "protect-essential-funds"
        | "insufficient-funds";
    };

/** Whether a generated NPC can afford an active PrimeRide offer without spending essentials. */
export function isNpcPrimeRideOfferAffordable(
  budget: NpcBudget,
  offer: NpcPrimeRideOffer,
): boolean {
  const totalFunds = budget.cash + budget.savings;
  return (
    offer.is_active &&
    offer.model_id.trim().length > 0 &&
    offer.name.trim().length > 0 &&
    PRIME_RIDE_MODEL_IDS.has(offer.model_id) &&
    Number.isSafeInteger(offer.price) &&
    offer.price > 0 &&
    Number.isSafeInteger(budget.cash) &&
    budget.cash >= npcEssentialReserve() &&
    Number.isSafeInteger(budget.savings) &&
    budget.savings >= 0 &&
    Number.isSafeInteger(totalFunds) &&
    totalFunds - npcEssentialReserve() >= offer.price
  );
}

/**
 * Applies a PrimeRide purchase to the generated NPC's local simulation budget.
 * The caller must supply a current catalogue offer; this function never
 * invents model prices, changes database records, or grants spawn authority.
 */
export function purchaseNpcPrimeRideVehicle(
  npc: PopulationIdentity,
  budget: NpcBudget,
  offer: NpcPrimeRideOffer,
  transaction: Readonly<{ id: string; minute: number }>,
): NpcVehiclePurchaseResult {
  const reject = (
    reason: Extract<NpcVehiclePurchaseResult, { accepted: false }>["reason"],
  ): NpcVehiclePurchaseResult => ({ accepted: false, budget, vehicle: null, reason });

  if (npc.source !== "generated" || !npc.id.trim()) return reject("invalid-npc");
  if (
    budget.npcId !== npc.id ||
    ![budget.cash, budget.savings, budget.income, budget.expenses].every(
      (value) => Number.isSafeInteger(value) && value >= 0,
    )
  )
    return reject("invalid-budget");
  if (
    !transaction.id.trim() ||
    !Number.isSafeInteger(transaction.minute) ||
    transaction.minute < 0
  )
    return reject("invalid-transaction");
  if (
    transaction.minute < budget.lastMinute ||
    (transaction.minute === budget.lastMinute &&
      budget.eventIdsAtLastMinute.includes(transaction.id))
  )
    return reject("duplicate-or-stale-transaction");
  if (
    !offer.is_active ||
    !offer.model_id.trim() ||
    !offer.name.trim() ||
    !PRIME_RIDE_MODEL_IDS.has(offer.model_id)
  )
    return reject("offer-unavailable");
  if (!Number.isSafeInteger(offer.price) || offer.price <= 0)
    return reject("invalid-price");

  const reserve = npcEssentialReserve();
  if (budget.cash < reserve) return reject("protect-essential-funds");
  const spendableCash = budget.cash - reserve;
  const cashContribution = Math.min(offer.price, spendableCash);
  const savingsContribution = offer.price - cashContribution;
  if (savingsContribution > budget.savings) return reject("insufficient-funds");
  const remainingCash = budget.cash - cashContribution;
  const remainingSavings = budget.savings - savingsContribution;
  const expenses = budget.expenses + offer.price;
  if (!Number.isSafeInteger(expenses)) return reject("invalid-budget");

  return {
    accepted: true,
    reason: null,
    budget: {
      ...budget,
      cash: remainingCash,
      savings: remainingSavings,
      expenses,
      lastMinute: transaction.minute,
      eventIdsAtLastMinute:
        transaction.minute === budget.lastMinute
          ? [...budget.eventIdsAtLastMinute, transaction.id]
          : [transaction.id],
    },
    vehicle: {
      id: transaction.id,
      npcId: npc.id,
      modelId: offer.model_id,
      name: offer.name,
      pricePaid: offer.price,
      purchasedAtMinute: transaction.minute,
    },
  };
}
