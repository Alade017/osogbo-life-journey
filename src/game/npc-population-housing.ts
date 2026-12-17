import type { NpcBudget } from "./npc-population-economy";
import { npcEssentialReserve } from "./npc-population-economy";

/** The five existing physical interiors. Shared-room is an accommodation, not an owned house type. */
export const NPC_PURCHASABLE_HOUSE_TYPES = [
  "single-room",
  "studio-flat",
  "mini-flat",
  "bungalow",
  "duplex",
] as const;

export type NpcPurchasableHouseType = (typeof NPC_PURCHASABLE_HOUSE_TYPES)[number];

/** NPC-owned properties use a compact shared template, independent of player house models. */
export const NPC_STANDARD_RESIDENCE_TYPE = "npc-standard" as const;
export type NpcResidenceHouseType = NpcPurchasableHouseType | typeof NPC_STANDARD_RESIDENCE_TYPE;

export type NpcHousePurchaseOffer = Readonly<{
  lotId: string;
  districtId: string;
  houseTypeId: NpcResidenceHouseType;
  /** Explicit catalogue value in the game's minor currency unit; never derived from rent. */
  purchasePriceMinor: number | null;
  available: boolean;
}>;

export type NpcOwnedProperty = Readonly<{
  id: string;
  ownerType: "npc-household";
  householdId: string;
  lotId: string;
  districtId: string;
  houseTypeId: NpcPurchasableHouseType;
  purchasePriceMinor: number;
  purchasedAtMinute: number;
}>;

export type NpcHousingState = Readonly<{
  schemaVersion: 1;
  ownedProperties: readonly NpcOwnedProperty[];
}>;

export type NpcHousePurchaseResult = Readonly<{
  accepted: boolean;
  reason:
    | "invalid-owner"
    | "invalid-offer"
    | "unpriced-property"
    | "unavailable-property"
    | "property-already-owned"
    | "household-already-owns-property"
    | "household-district-mismatch"
    | "insufficient-funds"
    | null;
  budgets: readonly NpcBudget[];
  housing: NpcHousingState;
  property: NpcOwnedProperty | null;
}>;

export const EMPTY_NPC_HOUSING_STATE: NpcHousingState = Object.freeze({
  schemaVersion: 1,
  ownedProperties: Object.freeze([]),
});

const validAmount = (amount: number) => Number.isSafeInteger(amount) && amount > 0;
const isHouseType = (value: string): value is NpcResidenceHouseType =>
  value === NPC_STANDARD_RESIDENCE_TYPE ||
  (NPC_PURCHASABLE_HOUSE_TYPES as readonly string[]).includes(value);

/**
 * Pure household purchase transaction. All household members contribute funds,
 * while each member retains their own essential cash reserve.
 * No player wallet, player property, shop stock or rental lease is accessed.
 */
export function purchaseNpcHouse(
  budgets: readonly NpcBudget[],
  householdMemberNpcIds: readonly string[],
  housing: NpcHousingState,
  offer: NpcHousePurchaseOffer,
  householdId: string,
  minute: number,
): NpcHousePurchaseResult {
  const reject = (
    reason: NonNullable<NpcHousePurchaseResult["reason"]>,
  ): NpcHousePurchaseResult => ({
    accepted: false,
    reason,
    budgets,
    housing,
    property: null,
  });

  const members = new Set(householdMemberNpcIds);
  if (
    !householdId.trim() ||
    members.size === 0 ||
    members.size !== householdMemberNpcIds.length ||
    budgets.length === 0 ||
    budgets.some((budget) => !members.has(budget.npcId)) ||
    new Set(budgets.map((budget) => budget.npcId)).size !== budgets.length ||
    budgets.some((budget) =>
      !Number.isSafeInteger(budget.cash) || budget.cash < 0 ||
      !Number.isSafeInteger(budget.savings) || budget.savings < 0 ||
      !Number.isSafeInteger(budget.expenses) || budget.expenses < 0
    )
  ) return reject("invalid-owner");

  if (
    !offer.lotId.trim() ||
    !offer.districtId.trim() ||
    !isHouseType(offer.houseTypeId) ||
    !Number.isSafeInteger(minute) ||
    minute < 0
  ) return reject("invalid-offer");
  if (offer.purchasePriceMinor === null) return reject("unpriced-property");
  if (!validAmount(offer.purchasePriceMinor)) return reject("invalid-offer");
  if (!offer.available) return reject("unavailable-property");
  if (housing.ownedProperties.some((property) => property.lotId === offer.lotId))
    return reject("property-already-owned");
  if (housing.ownedProperties.some((property) => property.householdId === householdId))
    return reject("household-already-owns-property");

  const orderedBudgets = budgets.slice().sort((a, b) => a.npcId.localeCompare(b.npcId));
  const spendableCash = orderedBudgets.reduce(
    (sum, budget) => sum + Math.max(0, budget.cash - npcEssentialReserve()),
    0,
  );
  const availableFunds = spendableCash + orderedBudgets.reduce((sum, budget) => sum + budget.savings, 0);
  if (!Number.isSafeInteger(availableFunds) || availableFunds < offer.purchasePriceMinor)
    return reject("insufficient-funds");

  let remaining = offer.purchasePriceMinor;
  const nextBudgets = orderedBudgets.map((budget): NpcBudget => {
    const cashAvailable = Math.max(0, budget.cash - npcEssentialReserve());
    const cashSpent = Math.min(cashAvailable, remaining);
    remaining -= cashSpent;
    const savingsSpent = Math.min(budget.savings, remaining);
    remaining -= savingsSpent;
    const nextMinute = Math.max(budget.lastMinute, minute);
    return {
      ...budget,
      cash: budget.cash - cashSpent,
      savings: budget.savings - savingsSpent,
      expenses: budget.expenses + cashSpent + savingsSpent,
      lastMinute: nextMinute,
      eventIdsAtLastMinute: nextMinute === budget.lastMinute ? budget.eventIdsAtLastMinute : [],
    };
  });

  if (remaining !== 0) return reject("insufficient-funds");
  const property: NpcOwnedProperty = {
    id: `npc-property:${offer.lotId}`,
    ownerType: "npc-household",
    householdId,
    lotId: offer.lotId,
    districtId: offer.districtId,
    houseTypeId: offer.houseTypeId,
    purchasePriceMinor: offer.purchasePriceMinor,
    purchasedAtMinute: minute,
  };
  const nextHousing: NpcHousingState = {
    schemaVersion: 1,
    ownedProperties: [...housing.ownedProperties, property],
  };

  return { accepted: true, reason: null, budgets: nextBudgets, housing: nextHousing, property };
}

/** NPC properties cannot be sold; no sale transaction is exposed. */
