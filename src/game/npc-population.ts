import town from "@/data/osogbo-town.json";
import { NPC_CATALOG } from "@/lib/npc-simulation";
import { NEIGHBORHOOD_ZONE_NPCS } from "@/game/neighborhood-interactions";

export const INITIAL_NPC_POPULATION = 100;
export const MAX_NPC_POPULATION = 500;

export type PopulationDistrictId = (typeof town.districts)[number]["id"];
export type PopulationSource = "social" | "zone" | "generated";
export type PopulationRole = "social" | "worker" | "resident" | "student" | "transport" | "public-service";

export type PopulationIdentity = Readonly<{
  id: string;
  name: string;
  role: string;
  category: PopulationRole;
  source: PopulationSource;
  /** Null for existing NPCs whose home district has not been resolved yet. */
  homeDistrictId: PopulationDistrictId | null;
  /** Existing location identifiers are preserved, not rewritten as district IDs. */
  legacyHomeSlug: string | null;
  legacyWorkSlug: string | null;
  /** Seed reserved for deterministic appearance generation. */
  appearanceSeed: number;
}>;

const FIRST_NAMES = [
  "Adebayo", "Funke", "Oluwaseun", "Bola", "Kemi", "Yemi", "Femi", "Dayo",
  "Wale", "Ronke", "Lekan", "Titi", "Segun", "Temitope", "Amina", "Chinedu",
  "Aisha", "Ifeoma", "Mariam", "Sola",
] as const;
const SURNAMES = [
  "Adeleke", "Oladimeji", "Afolabi", "Ogunbiyi", "Adetunji", "Olawale",
  "Balogun", "Ojo", "Adeyemi", "Salami", "Ogunleye", "Akinola", "Bello",
  "Oladipo", "Adebisi", "Oyetunde", "Okafor", "Yusuf", "Ibrahim", "Nwosu",
] as const;

const GENERATED_ROLES = [
  { category: "resident", role: "Resident" },
  { category: "worker", role: "Shop assistant" },
  { category: "resident", role: "Resident" },
  { category: "student", role: "Student" },
  { category: "worker", role: "Artisan" },
  { category: "resident", role: "Resident" },
  { category: "transport", role: "Transport worker" },
  { category: "worker", role: "Office worker" },
  { category: "resident", role: "Resident" },
  { category: "public-service", role: "Public service worker" },
] as const satisfies readonly { category: PopulationRole; role: string }[];

export function populationSeed(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
  }
  return hash >>> 0;
}

function existingIdentities(): PopulationIdentity[] {
  return [
    ...NPC_CATALOG.map((npc): PopulationIdentity => ({
      id: npc.id,
      name: npc.name,
      role: npc.role,
      category: "social",
      source: "social",
      homeDistrictId: null,
      legacyHomeSlug: npc.homeSlug,
      legacyWorkSlug: npc.workSlug,
      appearanceSeed: populationSeed(npc.id),
    })),
    ...NEIGHBORHOOD_ZONE_NPCS.map((npc): PopulationIdentity => ({
      id: npc.id,
      name: npc.name,
      role: npc.role,
      category: "worker",
      source: "zone",
      homeDistrictId: null,
      legacyHomeSlug: null,
      legacyWorkSlug: null,
      appearanceSeed: populationSeed(npc.id),
    })),
  ];
}

/** Stable roster: increasing the count appends identities without changing earlier records.
 * Generated identities are client-only; they are not valid targets for social RPCs.
 */
export function buildNpcPopulation(count = INITIAL_NPC_POPULATION): readonly PopulationIdentity[] {
  const existing = existingIdentities();
  if (!Number.isInteger(count) || count < existing.length || count > MAX_NPC_POPULATION) {
    throw new RangeError("Invalid NPC population size");
  }
  const districts = town.districts;
  if (!districts.length) throw new Error("NPC population requires authored districts");
  const ids = new Set(existing.map((npc) => npc.id));
  if (ids.size !== existing.length) throw new Error("Duplicate authored NPC identity");

  for (let i = 0; existing.length < count; i++) {
    const id = `population-npc-${String(i + 1).padStart(6, "0")}`;
    if (ids.has(id)) throw new Error(`Duplicate NPC identity: ${id}`);
    const role = GENERATED_ROLES[i % GENERATED_ROLES.length]!;
    const district = districts[i % districts.length]!;
    const first = FIRST_NAMES[i % FIRST_NAMES.length]!;
    const surname = SURNAMES[(Math.floor(i / FIRST_NAMES.length) + i * 7) % SURNAMES.length]!;
    existing.push({
      id,
      name: `${first} ${surname}`,
      role: role.role,
      category: role.category,
      source: "generated",
      homeDistrictId: district.id,
      legacyHomeSlug: null,
      legacyWorkSlug: null,
      appearanceSeed: populationSeed(id),
    });
    ids.add(id);
  }
  return Object.freeze(existing.map((npc) => Object.freeze(npc)));
}

export const NPC_POPULATION = buildNpcPopulation();
const populationById = new Map(NPC_POPULATION.map((npc) => [npc.id, npc]));

export function findPopulationNpc(id: string): PopulationIdentity | undefined {
  return populationById.get(id);
}

export function populationForDistrict(districtId: PopulationDistrictId): readonly PopulationIdentity[] {
  return NPC_POPULATION.filter((npc) => npc.homeDistrictId === districtId);
}
