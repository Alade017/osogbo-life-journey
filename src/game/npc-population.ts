import town from "@/data/osogbo-town.json";
import { osogboDistrictForPlace } from "@/lib/osogbo-districts";
import { NPC_CATALOG } from "@/lib/npc-simulation";
import { NEIGHBORHOOD_ZONE_NPCS } from "@/game/neighborhood-interactions";

export const INITIAL_NPC_POPULATION = 100;
export const MAX_NPC_POPULATION = 500;

export type PopulationDistrictId = (typeof town.districts)[number]["id"];
export type PopulationSource = "social" | "zone" | "generated";
export type PopulationRole =
  "social" | "worker" | "resident" | "student" | "transport" | "public-service";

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
  /** Present only when an available, salary-backed job is explicitly assigned. */
  employment?: import("./npc-population-employment").PopulationEmployment | undefined;
}>;

const FIRST_NAMES = [
  "Adebayo",
  "Funke",
  "Oluwaseun",
  "Bola",
  "Kemi",
  "Yemi",
  "Femi",
  "Dayo",
  "Wale",
  "Ronke",
  "Lekan",
  "Titi",
  "Segun",
  "Temitope",
  "Amina",
  "Chinedu",
  "Aisha",
  "Ifeoma",
  "Mariam",
  "Sola",
] as const;
const SURNAMES = [
  "Adeleke",
  "Oladimeji",
  "Afolabi",
  "Ogunbiyi",
  "Adetunji",
  "Olawale",
  "Balogun",
  "Ojo",
  "Adeyemi",
  "Salami",
  "Ogunleye",
  "Akinola",
  "Bello",
  "Oladipo",
  "Adebisi",
  "Oyetunde",
  "Okafor",
  "Yusuf",
  "Ibrahim",
  "Nwosu",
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

// Population design weights, not real-world census figures.
const DISTRICT_WEIGHTS: Readonly<Record<string, number>> = {
  "ogo-oluwa": 75,
  "isale-aro": 65,
  "oke-fia": 60,
  "oja-oba": 60,
  "oke-baale": 55,
  olaiya: 50,
  "ota-efun-testing-ground": 45,
  "old-garage": 35,
  "abere-ring-road": 30,
  riverside: 25,
};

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

  const allocated = new Map<string, number>();
  const weight = (id: string) => DISTRICT_WEIGHTS[id] ?? 1;
  const totalWeight = districts.reduce((sum, district) => sum + weight(district.id), 0);
  for (let i = 0; existing.length < count; i++) {
    const id = `population-npc-${String(i + 1).padStart(6, "0")}`;
    if (ids.has(id)) throw new Error(`Duplicate NPC identity: ${id}`);
    const role =
      GENERATED_ROLES[(i + Math.floor(i / GENERATED_ROLES.length)) % GENERATED_ROLES.length]!;
    // Largest cumulative deficit: stable allocation even when the population grows.
    const deficit = (id: string) => ((i + 1) * weight(id)) / totalWeight - (allocated.get(id) ?? 0);
    const district = districts.reduce((best, candidate) =>
      deficit(candidate.id) > deficit(best.id) ? candidate : best,
    );
    allocated.set(district.id, (allocated.get(district.id) ?? 0) + 1);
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

export function populationForDistrict(
  districtId: PopulationDistrictId,
): readonly PopulationIdentity[] {
  return NPC_POPULATION.filter((npc) => npc.homeDistrictId === districtId);
}

/** Canonical district neighborhoods own their registered residents. Fuel & Go is the
 * one explicit hand-built destination-area exception with its own verified local approach.
 * Other destination scenes retain their existing anonymous crowds until travel integration.
 */
export function populationForNeighborhood(slug: string): readonly PopulationIdentity[] | undefined {
  const districtId = slug === "city-centre"
    ? "olaiya"
    : slug === "fuel-and-go"
      ? osogboDistrictForPlace(slug, slug) ?? slug
      : slug;
  if (slug === "olaiya" || !town.districts.some((district) => district.id === districtId))
    return undefined;
  return populationForDistrict(districtId).filter((npc) => npc.source === "generated");
}
