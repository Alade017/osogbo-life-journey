import { WORLD_LOCATION_NODES } from "@/lib/city-world";
import { osogboDistrictForPlace } from "@/lib/osogbo-districts";
import type { PlayableLocationRecord } from "@/game/playable-district";
import {
  neighborhoodAreaForLocation,
  type NeighborhoodArea,
  type NeighborhoodObstacle,
} from "@/game/neighborhood-model";
import type { NpcHouseholdState } from "@/game/npc-population-households";

export type NpcNeighborhoodCompoundSource = Readonly<{
  districtId: string;
  area: NeighborhoodArea;
}>;

export type NpcNeighborhoodResidenceAssignment = Readonly<{
  ownerType: "npc-household";
  districtId: string;
  sceneSlug: string;
  obstacleId: string;
  lotId: string;
  householdId: string;
  residenceId: string;
  compoundId: string;
  memberNpcIds: readonly string[];
}>;

export type NpcNeighborhoodResidenceAllocation = Readonly<{
  assignments: readonly NpcNeighborhoodResidenceAssignment[];
  unassignedHouseholdIds: readonly string[];
}>;

function coveredByEnvironment(area: NeighborhoodArea, obstacle: NeighborhoodObstacle): boolean {
  const environment = area.environment;
  return !!environment &&
    Math.abs(obstacle.x - environment.x) <= environment.width / 2 &&
    Math.abs(obstacle.y - environment.y) <= environment.height / 2;
}

/** Uses only compound obstacles that R3FNeighborhoodSurface actually renders. */
export function allocateNpcHouseholdsToNeighborhoodCompounds(
  state: NpcHouseholdState,
  sources: readonly NpcNeighborhoodCompoundSource[],
): NpcNeighborhoodResidenceAllocation {
  const lotSources = new Map<string, { districtId: string; sceneSlug: string; obstacleId: string }>();
  const ambiguous = new Set<string>();
  for (const source of sources) {
    if (!source.districtId || !source.area.slug) continue;
    for (const obstacle of source.area.obstacles ?? []) {
      if (
        obstacle.kind !== "compound" ||
        obstacle.residentialOwnership !== "assignable" ||
        obstacle.visualManaged ||
        ![obstacle.x, obstacle.y, obstacle.width, obstacle.height].every(Number.isFinite) ||
        obstacle.width <= 0 ||
        obstacle.height <= 0 ||
        coveredByEnvironment(source.area, obstacle)
      ) continue;
      const key = `${source.area.slug}:${obstacle.id}`;
      const previous = lotSources.get(key);
      if (previous && previous.districtId !== source.districtId) {
        ambiguous.add(key);
        continue;
      }
      lotSources.set(key, {
        districtId: source.districtId,
        sceneSlug: source.area.slug,
        obstacleId: obstacle.id,
      });
    }
  }
  for (const key of ambiguous) lotSources.delete(key);

  const householdsByDistrict = new Map<string, typeof state.households[number][]>();
  for (const household of state.households) {
    const list = householdsByDistrict.get(household.districtId) ?? [];
    list.push(household);
    householdsByDistrict.set(household.districtId, list);
  }

  const lotsByDistrict = new Map<string, { sceneSlug: string; obstacleId: string }[]>();
  for (const lot of lotSources.values()) {
    const list = lotsByDistrict.get(lot.districtId) ?? [];
    list.push({ sceneSlug: lot.sceneSlug, obstacleId: lot.obstacleId });
    lotsByDistrict.set(lot.districtId, list);
  }

  const residenceById = new Map(state.residences.map((residence) => [residence.id, residence]));
  const assignments: NpcNeighborhoodResidenceAssignment[] = [];
  const unassignedHouseholdIds: string[] = [];
  for (const [districtId, households] of [...householdsByDistrict].sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const lots = (lotsByDistrict.get(districtId) ?? []).slice().sort(
      (a, b) => a.sceneSlug.localeCompare(b.sceneSlug) || a.obstacleId.localeCompare(b.obstacleId),
    );
    const orderedHouseholds = households.slice().sort((a, b) => a.id.localeCompare(b.id));
    orderedHouseholds.forEach((household, index) => {
      const lot = lots[index];
      if (!lot) {
        unassignedHouseholdIds.push(household.id);
        return;
      }
      const residence = residenceById.get(household.residenceId);
      if (!residence || residence.householdId !== household.id ||
          residence.districtId !== districtId) {
        unassignedHouseholdIds.push(household.id);
        return;
      }
      assignments.push({
        ownerType: "npc-household",
        districtId,
        sceneSlug: lot.sceneSlug,
        obstacleId: lot.obstacleId,
        lotId: `neighborhood-residence:${lot.sceneSlug}:${lot.obstacleId}`,
        householdId: household.id,
        residenceId: residence.id,
        compoundId: residence.compoundId,
        memberNpcIds: household.memberNpcIds,
      });
    });
  }

  return { assignments, unassignedHouseholdIds: unassignedHouseholdIds.sort() };
}

/** Resolve active location records to the same area geometry used by the live neighborhood scene. */
export function neighborhoodCompoundSourcesForLocations(
  locations: readonly PlayableLocationRecord[],
): readonly NpcNeighborhoodCompoundSource[] {
  const seen = new Set<string>();
  const sources: NpcNeighborhoodCompoundSource[] = [];
  for (const location of [...locations].sort((a, b) => a.slug.localeCompare(b.slug))) {
    const districtId =
      osogboDistrictForPlace(location.slug, location.slug) ??
      WORLD_LOCATION_NODES[location.slug]?.districtId;
    // Unknown location slugs are not silently treated as Olaiya residences.
    if (!districtId) continue;
    const area = neighborhoodAreaForLocation(location);
    const key = `${districtId}:${area.slug}`;
    if (seen.has(key)) continue;
    seen.add(key);
    sources.push({ districtId, area });
  }
  return sources;
}
