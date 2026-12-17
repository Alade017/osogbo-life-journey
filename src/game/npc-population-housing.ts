import { HOUSING } from "./housing/eligibility";
import type { PopulationDistrictId, PopulationIdentity } from "./npc-population";
import { npcEssentialReserve, type NpcBudget } from "./npc-population-economy";

export type NpcHouseOffer = Readonly<{
  propertyId: string;
  houseTypeId: string;
  districtId: PopulationDistrictId;
  purchasePrice: number;
  active: boolean;
}>;

export type NpcOwnedHome = Readonly<{
  propertyId: string;
  houseTypeId: string;
  districtId: PopulationDistrictId;
  purchasePrice: number;
  purchasedAtMinute: number;
}>;

export type NpcHousePurchase = Readonly<{
  accepted: boolean;
  budget: NpcBudget;
  home: NpcOwnedHome | null;
  reason: string | null;
}>;

const houseType = (id: string) => HOUSING.find((house) => house.id === id);

/** A purchase must come from an active, priced property listing backed by the shared house catalogue. */
export function isNpcHouseOfferAffordable(
  budget: NpcBudget,
  offer: NpcHouseOffer,
  currentHome: NpcOwnedHome | null = null,
): boolean {
  const nextType = houseType(offer.houseTypeId);
  const currentType = currentHome ? houseType(currentHome.houseTypeId) : undefined;
  if (
    !offer.active ||
    !offer.propertyId.trim() ||
    !nextType ||
    !Number.isSafeInteger(offer.purchasePrice) ||
    offer.purchasePrice <= 0 ||
    (currentHome && offer.purchasePrice <= currentHome.purchasePrice) ||
    (currentType &&
      nextType.floors <= currentType.floors &&
      nextType.bedrooms <= currentType.bedrooms)
  ) return false;
  return budget.cash + budget.savings - npcEssentialReserve() >= offer.purchasePrice;
}

/** Pure local simulation purchase. It never writes player property or wallet records. */
export function purchaseNpcHouse(
  npc: PopulationIdentity,
  budget: NpcBudget,
  currentHome: NpcOwnedHome | null,
  offer: NpcHouseOffer,
  transaction: Readonly<{ id: string; minute: number }>,
): NpcHousePurchase {
  const reject = (reason: string): NpcHousePurchase => ({
    accepted: false, budget, home: currentHome, reason,
  });
  if (npc.source !== "generated" || budget.npcId !== npc.id) return reject("Invalid NPC buyer.");
  if (!transaction.id.trim() || !Number.isSafeInteger(transaction.minute) || transaction.minute < 0)
    return reject("Invalid purchase transaction.");
  if (transaction.minute < budget.lastMinute ||
      (transaction.minute === budget.lastMinute && budget.eventIdsAtLastMinute.includes(transaction.id)))
    return reject("Duplicate or stale purchase.");
  if (!offer.active || offer.districtId !== npc.homeDistrictId && !npc.homeDistrictId)
    return reject("Property listing is not available to this NPC.");
  if (!isNpcHouseOfferAffordable(budget, offer, currentHome))
    return reject("NPC cannot afford this house upgrade.");

  const reserve = npcEssentialReserve();
  const cashSpend = Math.min(offer.purchasePrice, Math.max(0, budget.cash - reserve));
  const savingsSpend = offer.purchasePrice - cashSpend;
  const cash = budget.cash - cashSpend;
  const savings = budget.savings - savingsSpend;
  if (savings < 0 || cash < reserve) return reject("Essential funds must be protected.");
  const nextBudget: NpcBudget = {
    ...budget,
    cash,
    savings,
    expenses: budget.expenses + offer.purchasePrice,
    lastMinute: transaction.minute,
    eventIdsAtLastMinute:
      transaction.minute === budget.lastMinute
        ? [...budget.eventIdsAtLastMinute, transaction.id]
        : [transaction.id],
  };
  return {
    accepted: true,
    budget: nextBudget,
    home: {
      propertyId: offer.propertyId,
      houseTypeId: offer.houseTypeId,
      districtId: offer.districtId,
      purchasePrice: offer.purchasePrice,
      purchasedAtMinute: transaction.minute,
    },
    reason: null,
  };
}
