import type { PopulationIdentity } from "./npc-population";
import { NPC_PURCHASABLE_HOUSE_TYPES, type NpcOwnedProperty } from "./npc-population-housing";
import { initialNpcBudget, type NpcBudget, type NpcInventory, type NpcShopStockPurchase } from "./npc-population-economy";

export const NPC_HOUSEHOLD_SCHEMA_VERSION = 6;
export const NPC_HOUSEHOLD_STORAGE_KEY = "osogbo-life:npc-households:v6";
export const LEGACY_NPC_HOUSEHOLD_STORAGE_KEY = "osogbo-life:npc-households:v5";
export const LEGACY_V4_NPC_HOUSEHOLD_STORAGE_KEY = "osogbo-life:npc-households:v4";
export const LEGACY_V3_NPC_HOUSEHOLD_STORAGE_KEY = "osogbo-life:npc-households:v3";
export const NPC_HOUSEHOLD_CAPACITY = 4;

export type NpcHousehold = Readonly<{
  id: string;
  districtId: NonNullable<PopulationIdentity["homeDistrictId"]>;
  memberNpcIds: readonly string[];
  residenceId: string;
}>;

/** One district-owned compound per NPC household; never player property. */
export type NpcResidentialCompound = Readonly<{
  id: string;
  districtId: NonNullable<PopulationIdentity["homeDistrictId"]>;
  residenceIds: readonly string[];
  /** Null until household entry, interior geometry and access validation are implemented. */
  scene: null;
  placement: "unplaced";
}>;

/** A logical assignment only. Unplaced residences do not authorize scene entry or rest. */
export type NpcResidence = Readonly<{
  id: string;
  districtId: NonNullable<PopulationIdentity["homeDistrictId"]>;
  householdId: string;
  compoundId: string;
  placement: "unplaced";
  scene: null;
  restStations: readonly [];
}>;

export type NpcHouseholdState = Readonly<{
  schemaVersion: typeof NPC_HOUSEHOLD_SCHEMA_VERSION;
  compounds: readonly NpcResidentialCompound[];
  households: readonly NpcHousehold[];
  residences: readonly NpcResidence[];
  /** NPC household purchases only; never player-owned property records. */
  ownedProperties: readonly NpcOwnedProperty[];
  /** NPC-only starting balances and transaction high-water marks. */
  npcBudgets: readonly NpcBudget[];
  /** Durable NPC-owned shop inventory; separate from player inventory. */
  npcInventories: readonly NpcInventory[];
  npcShopStockPurchases: readonly NpcShopStockPurchase[];
}>;

/** Storage boundary: replace this adapter with a database-backed implementation later.
 * Simulation code should depend on this contract, never on localStorage or a DB client.
 */
export interface NpcHouseholdRepository {
  load(): NpcHouseholdState | null;
  save(state: NpcHouseholdState): void;
}

export interface NpcHouseholdStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const generatedResidents = (population: readonly PopulationIdentity[]) =>
  population.filter(
    (identity) => identity.source === "generated" && identity.homeDistrictId !== null,
  );

export function createDefaultNpcHouseholdState(
  population: readonly PopulationIdentity[],
): NpcHouseholdState {
  const byDistrict = new Map<string, PopulationIdentity[]>();
  for (const identity of generatedResidents(population)) {
    const districtId = identity.homeDistrictId!;
    const members = byDistrict.get(districtId) ?? [];
    members.push(identity);
    byDistrict.set(districtId, members);
  }

  const compounds: NpcResidentialCompound[] = [];
  const households: NpcHousehold[] = [];
  const residences: NpcResidence[] = [];
  for (const [districtId, members] of [...byDistrict.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    members.sort((a, b) => a.id.localeCompare(b.id));
    for (let offset = 0; offset < members.length; offset += NPC_HOUSEHOLD_CAPACITY) {
      const sequence = Math.floor(offset / NPC_HOUSEHOLD_CAPACITY) + 1;
      const id = `npc-household:${districtId}:${String(sequence).padStart(3, "0")}`;
      const compoundId = `npc-compound:${districtId}:${String(sequence).padStart(3, "0")}`;
      const residenceId = `npc-residence:${districtId}:${String(sequence).padStart(3, "0")}`;
      households.push({
        id,
        districtId: districtId as NpcHousehold["districtId"],
        memberNpcIds: members.slice(offset, offset + NPC_HOUSEHOLD_CAPACITY).map((member) => member.id),
        residenceId,
      });
      residences.push({
        id: residenceId,
        districtId: districtId as NpcResidence["districtId"],
        householdId: id,
        compoundId,
        placement: "unplaced",
        scene: null,
        restStations: [],
      });
      compounds.push({
        id: compoundId,
        districtId: districtId as NpcResidentialCompound["districtId"],
        residenceIds: [residenceId],
        scene: null,
        placement: "unplaced",
      });
    }
  }
  return {
    schemaVersion: NPC_HOUSEHOLD_SCHEMA_VERSION,
    compounds,
    households,
    residences,
    ownedProperties: [],
    npcInventories: generatedResidents(population).map((identity) => ({ npcId: identity.id, items: [] })),
    npcShopStockPurchases: [],
    npcBudgets: generatedResidents(population).flatMap((identity) => {
      const budget = initialNpcBudget(identity);
      return budget ? [budget] : [];
    }),
  };
}

export function validateNpcHouseholdState(
  state: unknown,
  population: readonly PopulationIdentity[],
): state is NpcHouseholdState {
  if (!isRecord(state) || state.schemaVersion !== NPC_HOUSEHOLD_SCHEMA_VERSION ||
      !Array.isArray(state.compounds) || !Array.isArray(state.households) ||
      !Array.isArray(state.residences) || !Array.isArray(state.ownedProperties) ||
      !Array.isArray(state.npcBudgets) || !Array.isArray(state.npcInventories) ||
      !Array.isArray(state.npcShopStockPurchases)) return false;

  const expected = generatedResidents(population);
  const expectedById = new Map(expected.map((identity) => [identity.id, identity]));
  const expectedDistricts = new Set(expected.map((identity) => identity.homeDistrictId!));
  const compoundIds = new Set<string>();
  const compoundById = new Map<string, NpcResidentialCompound>();
  const householdIds = new Set<string>();
  const residenceIds = new Set<string>();
  const assignedNpcIds = new Set<string>();
  const residencesById = new Map<string, NpcResidence>();

  for (const raw of state.compounds) {
    if (!isRecord(raw) || typeof raw.id !== "string" || !raw.id.trim() ||
        typeof raw.districtId !== "string" || raw.scene !== null || raw.placement !== "unplaced" ||
        !Array.isArray(raw.residenceIds) || raw.residenceIds.length !== 1 ||
        compoundIds.has(raw.id))
      return false;
    compoundIds.add(raw.id);
    compoundById.set(raw.id, raw as unknown as NpcResidentialCompound);
  }
  if ([...expectedDistricts].some(districtId =>
      ![...compoundById.values()].some(compound => compound.districtId === districtId))) return false;

  for (const raw of state.residences) {
    if (!isRecord(raw) || typeof raw.id !== "string" || !raw.id.trim() ||
        typeof raw.householdId !== "string" || typeof raw.compoundId !== "string" ||
        typeof raw.districtId !== "string" || raw.placement !== "unplaced" ||
        raw.scene !== null || !Array.isArray(raw.restStations) || raw.restStations.length !== 0 ||
        residenceIds.has(raw.id)) return false;
    const compound = compoundById.get(raw.compoundId);
    if (!compound || compound.districtId !== raw.districtId) return false;
    residenceIds.add(raw.id);
    residencesById.set(raw.id, raw as unknown as NpcResidence);
  }

  const compoundResidenceIds = new Set<string>();
  for (const compound of compoundById.values()) {
    for (const residenceId of compound.residenceIds) {
      if (typeof residenceId !== "string" || compoundResidenceIds.has(residenceId)) return false;
      const residence = residencesById.get(residenceId);
      if (!residence || residence.compoundId !== compound.id || residence.districtId !== compound.districtId)
        return false;
      compoundResidenceIds.add(residenceId);
    }
  }
  if (compoundResidenceIds.size !== residenceIds.size) return false;

  for (const raw of state.households) {
    if (!isRecord(raw) || typeof raw.id !== "string" || !raw.id.trim() ||
        typeof raw.districtId !== "string" || typeof raw.residenceId !== "string" ||
        !Array.isArray(raw.memberNpcIds) || raw.memberNpcIds.length < 1 ||
        raw.memberNpcIds.length > NPC_HOUSEHOLD_CAPACITY || householdIds.has(raw.id)) return false;
    householdIds.add(raw.id);
    const residence = residencesById.get(raw.residenceId);
    if (!residence || residence.householdId !== raw.id || residence.districtId !== raw.districtId)
      return false;
    for (const npcId of raw.memberNpcIds) {
      if (typeof npcId !== "string" || assignedNpcIds.has(npcId)) return false;
      const identity = expectedById.get(npcId);
      if (!identity || identity.homeDistrictId !== raw.districtId) return false;
      assignedNpcIds.add(npcId);
    }
  }

  if (residencesById.size !== householdIds.size ||
      compoundById.size !== householdIds.size ||
      assignedNpcIds.size !== expectedById.size) return false;

  const householdById = new Map(
    (state.households as NpcHousehold[]).map((household) => [household.id, household]),
  );
  const propertyIds = new Set<string>();
  const propertyLotIds = new Set<string>();
  const propertyHouseholdIds = new Set<string>();
  const houseTypes = new Set<string>(NPC_PURCHASABLE_HOUSE_TYPES);
  for (const raw of state.ownedProperties) {
    if (!isRecord(raw) || typeof raw.id !== "string" || !raw.id.trim() ||
        raw.ownerType !== "npc-household" ||
        typeof raw.householdId !== "string" ||
        typeof raw.lotId !== "string" || !raw.lotId.trim() ||
        typeof raw.districtId !== "string" ||
        typeof raw.houseTypeId !== "string" || !houseTypes.has(raw.houseTypeId) ||
        !Number.isSafeInteger(raw.purchasePriceMinor) || (raw.purchasePriceMinor as number) <= 0 ||
        !Number.isSafeInteger(raw.purchasedAtMinute) || (raw.purchasedAtMinute as number) < 0 ||
        propertyIds.has(raw.id) || propertyLotIds.has(raw.lotId) ||
        propertyHouseholdIds.has(raw.householdId)) return false;
    const household = householdById.get(raw.householdId);
    // Relocation is not implemented; a household may only own a property in its home district.
    if (!household || household.districtId !== raw.districtId) return false;
    propertyIds.add(raw.id);
    propertyLotIds.add(raw.lotId);
    propertyHouseholdIds.add(raw.householdId);
  }

  const budgetNpcIds = new Set<string>();
  for (const raw of state.npcBudgets) {
    if (!isRecord(raw) || typeof raw.npcId !== "string" || !expectedById.has(raw.npcId) ||
        ![raw.cash, raw.savings, raw.income, raw.expenses].every(
          (value) => Number.isSafeInteger(value) && (value as number) >= 0,
        ) ||
        !Number.isSafeInteger(raw.lastMinute) || (raw.lastMinute as number) < -1 ||
        !Array.isArray(raw.eventIdsAtLastMinute) ||
        raw.eventIdsAtLastMinute.some((id) => typeof id !== "string" || !id.trim()) ||
        new Set(raw.eventIdsAtLastMinute).size !== raw.eventIdsAtLastMinute.length ||
        ((raw.lastMinute as number) === -1 && raw.eventIdsAtLastMinute.length > 0) ||
        budgetNpcIds.has(raw.npcId)) return false;
    budgetNpcIds.add(raw.npcId);
  }
  const reservedOfferIds = new Set<string>();
  for (const raw of state.npcShopStockPurchases) {
    if (!isRecord(raw) || typeof raw.offerId !== "string" || !raw.offerId.trim() ||
        !Number.isSafeInteger(raw.quantity) || (raw.quantity as number) < 1 ||
        reservedOfferIds.has(raw.offerId)) return false;
    reservedOfferIds.add(raw.offerId);
  }

  const inventoryNpcIds = new Set<string>();
  for (const raw of state.npcInventories) {
    if (!isRecord(raw) || typeof raw.npcId !== "string" || !expectedById.has(raw.npcId) ||
        !Array.isArray(raw.items) || inventoryNpcIds.has(raw.npcId)) return false;
    const itemIds = new Set<string>();
    for (const item of raw.items) {
      if (!isRecord(item) || typeof item.itemId !== "string" || !item.itemId.trim() ||
          typeof item.name !== "string" || !item.name.trim() ||
          !Number.isSafeInteger(item.quantity) || (item.quantity as number) < 1 ||
          !Number.isSafeInteger(item.maxStack) || (item.maxStack as number) < 1 ||
          typeof item.stackable !== "boolean" ||
          (item.quantity as number) > (item.stackable ? item.maxStack as number : 1) ||
          itemIds.has(item.itemId)) return false;
      itemIds.add(item.itemId);
    }
    inventoryNpcIds.add(raw.npcId);
  }
  if (inventoryNpcIds.size !== expectedById.size ||
      [...expectedById.keys()].some((id) => !inventoryNpcIds.has(id))) return false;

  if (budgetNpcIds.size !== expectedById.size ||
      [...expectedById.keys()].some((id) => !budgetNpcIds.has(id))) return false;

  return expectedById.size === 0 || [...expectedById.keys()].every((id) => assignedNpcIds.has(id));
}

export function createMemoryNpcHouseholdRepository(
  initial: NpcHouseholdState | null = null,
): NpcHouseholdRepository {
  let state = initial;
  return {
    load: () => state,
    save: (next) => { state = next; },
  };
}

export function createLocalNpcHouseholdRepository(
  storage: NpcHouseholdStorage,
  population: readonly PopulationIdentity[],
): NpcHouseholdRepository {
  return {
    load() {
      try {
        const current = storage.getItem(NPC_HOUSEHOLD_STORAGE_KEY);
        if (current) {
          const parsed: unknown = JSON.parse(current);
          return validateNpcHouseholdState(parsed, population) ? parsed : null;
        }

        const legacyV5 = storage.getItem(LEGACY_NPC_HOUSEHOLD_STORAGE_KEY);
        const legacyV4 = legacyV5 ? null : storage.getItem(LEGACY_V4_NPC_HOUSEHOLD_STORAGE_KEY);
        const legacyV3 = legacyV5 || legacyV4 ? null : storage.getItem(LEGACY_V3_NPC_HOUSEHOLD_STORAGE_KEY);
        const legacy = legacyV5 ?? legacyV4 ?? legacyV3;
        if (!legacy) return null;
        const parsed: unknown = JSON.parse(legacy);
        const expectedLegacyVersion = legacyV5 ? 5 : legacyV4 ? 4 : 3;
        if (!isRecord(parsed) || parsed.schemaVersion !== expectedLegacyVersion ||
            !Array.isArray(parsed.compounds) || !Array.isArray(parsed.households) ||
            !Array.isArray(parsed.residences)) return null;

        // v3/v4 saves had no durable NPC budgets. Seed the same provisional balances
        // the runtime previously generated, without treating them as earned income.
        const migrated = {
          ...parsed,
          schemaVersion: NPC_HOUSEHOLD_SCHEMA_VERSION,
          ownedProperties: Array.isArray(parsed.ownedProperties) ? parsed.ownedProperties : [],
          npcInventories: generatedResidents(population).map((identity) => ({ npcId: identity.id, items: [] })),
          npcShopStockPurchases: [],
          npcBudgets: Array.isArray(parsed.npcBudgets) ? parsed.npcBudgets : generatedResidents(population).flatMap((identity) => {
            const budget = initialNpcBudget(identity);
            return budget ? [budget] : [];
          }),
        };
        if (!validateNpcHouseholdState(migrated, population)) return null;
        try {
          storage.setItem(NPC_HOUSEHOLD_STORAGE_KEY, JSON.stringify(migrated));
        } catch {
          // The migrated state remains usable in memory if browser storage is read-only.
        }
        return migrated;
      } catch {
        return null;
      }
    },
    save(state) {
      if (!validateNpcHouseholdState(state, population)) {
        throw new TypeError("Invalid NPC household state");
      }
      storage.setItem(NPC_HOUSEHOLD_STORAGE_KEY, JSON.stringify(state));
    },
  };
}

export function createBrowserNpcHouseholdRepository(
  population: readonly PopulationIdentity[],
): NpcHouseholdRepository | null {
  if (typeof window === "undefined") return null;
  try {
    return createLocalNpcHouseholdRepository(window.localStorage, population);
  } catch {
    return null;
  }
}

export function findNpcHousehold(
  state: NpcHouseholdState,
  npcId: string,
): NpcHousehold | undefined {
  return state.households.find((household) => household.memberNpcIds.includes(npcId));
}

export function findNpcResidence(
  state: NpcHouseholdState,
  residenceId: string,
): NpcResidence | undefined {
  return state.residences.find((residence) => residence.id === residenceId);
}

export function findNpcResidentialCompound(
  state: NpcHouseholdState,
  compoundId: string,
): NpcResidentialCompound | undefined {
  return state.compounds.find((compound) => compound.id === compoundId);
}
