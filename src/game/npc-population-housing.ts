import type { NpcBudget } from "./npc-population-economy";
import { npcEssentialReserve } from "./npc-population-economy";

/** These are the five existing physical interiors. Shared-room is intentionally excluded. */
export const NPC_PURCHASABLE_HOUSE_TYPES = [
  "single-room",
  "studio-flat",
  "mini-flat",
  "bungalow",
  "duplex",
] as const;

export type NpcPurchasableHouseType = (typeof NPC_PURCHASABLE_HOUSE_TYPES)[number];

export type NpcHousePurchaseOffer = Readonly<{
  /** Stable physical lot identity from authored neighborhood/property data. */
  lotId: string;
  districtId: string;
  houseTypeId: NpcPurchasableHouseType;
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
    | "insufficient-funds"
    | null;
  budget: NpcBudget;
  housing: NpcHousingState;
  property: NpcOwnedProperty | null;
}>;

export const EMPTY_NPC_HOUSING_STATE: NpcHousingState = Object.freeze({
  schemaVersion: 1,
  ownedProperties: Object.freeze([]),
});

const validAmount = (amount: number) => Number.isSafeInteger(amount) && amount > 0;
const isHouseType = (value: string): value is NpcPurchasableHouseType =>
  (NPC_PURCHASABLE_HOUSE_TYPES as readonly string[]).includes(value);

/**
 * Pure, NPC-only purchase transaction.
 * It never touches player wallets, player property tables, shop stock or rental leases.
 * Cash above the essential reserve is spent first, then savings. No credit is created.
 */
export function purchaseNpcHouse(
  budget: NpcBudget,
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
    budget,
    housing,
    property: null,
  });

  if (!householdId.trim() || budget.npcId.trim().length === 0) return reject("invalid-owner");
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

  const spendableCash = Math.max(0, budget.cash - npcEssentialReserve());
  const availableFunds = spendableCash + budget.savings;
  if (availableFunds < offer.purchasePriceMinor) return reject("insufficient-funds");

  const cashSpent = Math.min(spendableCash, offer.purchasePriceMinor);
  const savingsSpent = offer.purchasePriceMinor - cashSpent;
  const nextBudget: NpcBudget = {
    ...budget,
    cash: budget.cash - cashSpent,
    savings: budget.savings - savingsSpent,
    expenses: budget.expenses + offer.purchasePriceMinor,
    lastMinute: Math.max(budget.lastMinute, minute),
    eventIdsAtLastMinute: [],
  };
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

  return {
    accepted: true,
    reason: null,
    budget: nextBudget,
    housing: nextHousing,
    property,
  };
}

/** NPC properties cannot be sold. Ownership is intentionally one-way in this phase. */
export function sellNpcHouse(): never {
  throw new Error("NPC-owned houses cannot be sold.");
}
