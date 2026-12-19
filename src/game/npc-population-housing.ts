import town from "@/data/osogbo-town.json";
import { HOUSING } from "./housing/eligibility";
import type { PopulationDistrictId, PopulationIdentity } from "./npc-population";
import { npcEssentialReserve, type NpcBudget } from "./npc-population-economy";

export type NpcHouseResidenceMapping = Readonly<{
  compoundId: string;
  obstacleId: string;
  sceneSlug: string;
  districtId: PopulationDistrictId;
}>;

export type NpcHouseOffer = Readonly<{
  propertyId: string;
  houseTypeId: string;
  districtId: PopulationDistrictId;
  purchasePrice: number;
  active: boolean;
  /** Present only when listing metadata explicitly identifies a real scene compound. */
  residenceMapping?: NpcHouseResidenceMapping | null;
}>;

export type NpcOwnedHome = Readonly<{
  propertyId: string;
  houseTypeId: string;
  districtId: PopulationDistrictId;
  purchasePrice: number;
  purchasedAtMinute: number;
  residenceMapping?: NpcHouseResidenceMapping | null;
}>;

export type NpcHousePurchase = Readonly<{
  accepted: boolean;
  budget: NpcBudget;
  home: NpcOwnedHome | null;
  reason: string | null;
}>;

const houseType = (id: string) => HOUSING.find((house) => house.id === id);
const districtIds = new Set<string>(town.districts.map((district) => district.id));

function hasVerifiedResidenceMapping(
  mapping: NpcHouseResidenceMapping | null | undefined,
  districtId: string,
): mapping is NpcHouseResidenceMapping {
  return !!mapping &&
    districtIds.has(mapping.districtId) &&
    mapping.districtId === districtId &&
    !!mapping.obstacleId.trim() &&
    !!mapping.sceneSlug.trim() &&
    mapping.compoundId === `${mapping.districtId}:${mapping.sceneSlug}:${mapping.obstacleId}`;
}

function parseResidenceMapping(
  value: unknown,
  listingDistrictId: string,
): NpcHouseResidenceMapping | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const mapping = value as Record<string, unknown>;
  const { compound_id, obstacle_id, scene_slug, district_id } = mapping;
  if (
    typeof compound_id !== "string" || !compound_id.trim() ||
    typeof obstacle_id !== "string" || !obstacle_id.trim() ||
    typeof scene_slug !== "string" || !scene_slug.trim() ||
    typeof district_id !== "string" || !districtIds.has(district_id) ||
    district_id !== listingDistrictId ||
    compound_id !== `${district_id}:${scene_slug}:${obstacle_id}`
  ) return null;
  return {
    compoundId: compound_id,
    obstacleId: obstacle_id,
    sceneSlug: scene_slug,
    districtId: district_id as PopulationDistrictId,
  };
}

/** Normalize active listings from the existing property catalogue. */
export function parseNpcHouseOffers(
  rows: readonly Readonly<{
    id: string;
    house_type_id: string | null;
    purchase_price: number | null;
    metadata: unknown;
    location_id?: string | null;
  }>[],
  locationDistricts: ReadonlyMap<string, string> = new Map(),
): readonly NpcHouseOffer[] {
  return rows.flatMap((row) => {
    if (
      !row.house_type_id ||
      !houseType(row.house_type_id) ||
      !Number.isSafeInteger(row.purchase_price) ||
      (row.purchase_price ?? 0) <= 0 ||
      !row.id.trim() ||
      !row.metadata ||
      typeof row.metadata !== "object" ||
      Array.isArray(row.metadata)
    ) return [];
    const metadata = row.metadata as Record<string, unknown>;
    const metadataDistrict = metadata["home_district"];
    // When a database location is present, its canonical map relation is mandatory.
    // Legacy metadata is accepted only by pure callers that have no location_id.
    const districtId = row.location_id
      ? locationDistricts.get(row.location_id)
      : metadataDistrict;
    if (typeof districtId !== "string" || !districtIds.has(districtId)) return [];
    return [{
      propertyId: row.id,
      houseTypeId: row.house_type_id,
      districtId: districtId as PopulationDistrictId,
      purchasePrice: row.purchase_price!,
      active: true,
      residenceMapping: parseResidenceMapping(metadata["residential_compound"], districtId),
    }];
  });
}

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
    !hasVerifiedResidenceMapping(offer.residenceMapping, offer.districtId) ||
    !nextType ||
    !Number.isSafeInteger(offer.purchasePrice) ||
    offer.purchasePrice <= 0 ||
    (currentHome && offer.purchasePrice <= currentHome.purchasePrice) ||
    (currentType &&
      nextType.floors <= currentType.floors &&
      nextType.bedrooms <= currentType.bedrooms)
  ) return false;
  return budget.cash >= npcEssentialReserve() && budget.cash + budget.savings - npcEssentialReserve() >= offer.purchasePrice;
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
  if (!offer.active || offer.districtId !== npc.homeDistrictId)
    return reject("Property listing is not available to this NPC.");
  if (!hasVerifiedResidenceMapping(offer.residenceMapping, offer.districtId))
    return reject("Property listing has no verified residential compound mapping.");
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
      residenceMapping: offer.residenceMapping,
    },
    reason: null,
  };
}
