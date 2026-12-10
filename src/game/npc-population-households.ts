import type { PopulationIdentity } from "./npc-population";

export const NPC_HOUSEHOLD_SCHEMA_VERSION = 2;
export const NPC_HOUSEHOLD_STORAGE_KEY = "osogbo-life:npc-households:v2";
export const NPC_HOUSEHOLD_CAPACITY = 4;

export type NpcHousehold = Readonly<{
  id: string;
  districtId: NonNullable<PopulationIdentity["homeDistrictId"]>;
  memberNpcIds: readonly string[];
  residenceId: string;
}>;

/** A district-owned NPC compound groups private household residences, not player property. */
export type NpcResidentialCompound = Readonly<{
  id: string;
  districtId: NonNullable<PopulationIdentity["homeDistrictId"]>;
  residenceIds: readonly string[];
  /** Null until a real, mounted compound scene and its entrance are authored. */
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
    const compoundId = `npc-compound:${districtId}`;
    const districtResidenceIds: string[] = [];
    for (let offset = 0; offset < members.length; offset += NPC_HOUSEHOLD_CAPACITY) {
      const sequence = Math.floor(offset / NPC_HOUSEHOLD_CAPACITY) + 1;
      const id = `npc-household:${districtId}:${String(sequence).padStart(3, "0")}`;
      const residenceId = `npc-residence:${districtId}:${String(sequence).padStart(3, "0")}`;
      households.push({
        id,
        districtId: districtId as NpcHousehold["districtId"],
        memberNpcIds: members.slice(offset, offset + NPC_HOUSEHOLD_CAPACITY).map((member) => member.id),
        residenceId,
      });
      districtResidenceIds.push(residenceId);
      residences.push({
        id: residenceId,
        districtId: districtId as NpcResidence["districtId"],
        householdId: id,
        compoundId,
        placement: "unplaced",
        scene: null,
        restStations: [],
      });
    }
    compounds.push({
      id: compoundId,
      districtId: districtId as NpcResidentialCompound["districtId"],
      residenceIds: districtResidenceIds,
      scene: null,
      placement: "unplaced",
    });
  }

  return { schemaVersion: NPC_HOUSEHOLD_SCHEMA_VERSION, compounds, households, residences };
}

export function validateNpcHouseholdState(
  state: unknown,
  population: readonly PopulationIdentity[],
): state is NpcHouseholdState {
  if (!isRecord(state) || state.schemaVersion !== NPC_HOUSEHOLD_SCHEMA_VERSION ||
      !Array.isArray(state.compounds) || !Array.isArray(state.households) ||
      !Array.isArray(state.residences)) return false;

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
        !Array.isArray(raw.residenceIds) || raw.residenceIds.length === 0 ||
        compoundIds.has(raw.id) || [...compoundById.values()].some(item => item.districtId === raw.districtId))
      return false;
    compoundIds.add(raw.id);
    compoundById.set(raw.id, raw as unknown as NpcResidentialCompound);
  }
  if (compoundById.size !== expectedDistricts.size ||
      [...expectedDistricts].some(districtId =>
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

  if (residencesById.size !== householdIds.size || assignedNpcIds.size !== expectedById.size) return false;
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
        const raw = storage.getItem(NPC_HOUSEHOLD_STORAGE_KEY);
        if (!raw) return null;
        const parsed: unknown = JSON.parse(raw);
        return validateNpcHouseholdState(parsed, population) ? parsed : null;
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
