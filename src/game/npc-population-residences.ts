import town from "@/data/osogbo-town.json";
import type { NeighborhoodArea, NeighborhoodObstacle } from "./neighborhood-model";
import { NEIGHBORHOOD_NPC_STRUCTURE_CLEARANCE } from "./neighborhood-npc-layout";
import { populationSeed, type PopulationDistrictId, type PopulationIdentity } from "./npc-population";

/**
 * A residential compound is a footprint already present in a district scene.
 * It deliberately has no entrance or house type until those are authored in scene data.
 */
export type ResidentialCompoundDefinition = Readonly<{
  id: string;
  obstacleId: string;
  sceneSlug: string;
  districtId: PopulationDistrictId;
  position: Readonly<{ x: number; y: number }>;
  footprint: Readonly<{ width: number; depth: number }>;
  /** Deterministic roadside approach candidate; scene navigation must still validate it. */
  roadsideApproach: Readonly<{ x: number; y: number }> | null;
  houseTypeId: null;
}>;

const districtIds = new Set<string>(town.districts.map((district) => district.id));

function isCompoundFootprint(obstacle: NeighborhoodObstacle): boolean {
  return obstacle.kind === "compound" &&
    obstacle.residential === true &&
    obstacle.id.trim().length > 0 &&
    [obstacle.x, obstacle.y, obstacle.width, obstacle.height].every(Number.isFinite) &&
    obstacle.width > 0 &&
    obstacle.height > 0;
}

function containsPoint(
  obstacle: NeighborhoodObstacle,
  point: Readonly<{ x: number; y: number }>,
): boolean {
  return Math.abs(point.x - obstacle.x) < obstacle.width / 2 &&
    Math.abs(point.y - obstacle.y) < obstacle.height / 2;
}

/**
 * Returns a candidate beside a road segment that actually spans the compound's frontage.
 * It rejects points inside another obstacle. This is still only a candidate: the scene
 * pathfinder must validate reachability before assigning an NPC to the compound.
 */
function roadsideApproach(
  area: NeighborhoodArea,
  obstacle: NeighborhoodObstacle,
): Readonly<{ x: number; y: number }> | null {
  const candidates = (area.roads ?? []).flatMap((road) => {
    const vertical = road.axis === "vertical";
    const along = vertical ? obstacle.y : obstacle.x;
    if (
      (road.start !== undefined && along < road.start) ||
      (road.end !== undefined && along > road.end)
    ) return [];

    const roadDistance = Math.abs((vertical ? obstacle.x : obstacle.y) - road.offset);
    const edgeDistance = roadDistance - (vertical ? obstacle.width : obstacle.height) / 2;
    if (!Number.isFinite(edgeDistance) || edgeDistance < road.width / 2) return [];

    const side = road.offset < (vertical ? obstacle.x : obstacle.y) ? -1 : 1;
    const point = vertical
      ? { x: obstacle.x + side * (obstacle.width / 2 + NEIGHBORHOOD_NPC_STRUCTURE_CLEARANCE + 2), y: obstacle.y }
      : { x: obstacle.x, y: obstacle.y + side * (obstacle.height / 2 + NEIGHBORHOOD_NPC_STRUCTURE_CLEARANCE + 2) };
    if (![point.x, point.y].every(Number.isFinite)) return [];
    if ((area.obstacles ?? []).some((other) => other.id !== obstacle.id && containsPoint(other, point)))
      return [];
    return [{ point, distance: Math.hypot(point.x - (vertical ? road.offset : obstacle.x), point.y - (vertical ? obstacle.y : road.offset)) }];
  });
  candidates.sort((a, b) => a.distance - b.distance);
  return candidates[0]?.point ?? null;
}

/**
 * Exposes only explicitly authored residential compound footprints as stable, district-scoped
 * records. Decorative/unclassified compounds are excluded. No coordinates are converted between
 * scene systems and no unverified door is inferred.
 */
export function residentialCompoundsForArea(
  area: NeighborhoodArea,
): readonly ResidentialCompoundDefinition[] {
  if (!area.districtId || !districtIds.has(area.districtId) || !area.slug.trim()) return [];
  const seen = new Set<string>();
  return (area.obstacles ?? []).flatMap((obstacle) => {
    if (!isCompoundFootprint(obstacle)) return [];
    const id = `${area.districtId}:${area.slug}:${obstacle.id}`;
    if (seen.has(id)) return [];
    seen.add(id);
    return [{
      id,
      obstacleId: obstacle.id,
      sceneSlug: area.slug,
      districtId: area.districtId as PopulationDistrictId,
      position: { x: obstacle.x, y: obstacle.y },
      footprint: { width: obstacle.width, depth: obstacle.height },
      roadsideApproach: roadsideApproach(area, obstacle),
      houseTypeId: null,
    }];
  });
}


export type ResidentialHomeAssignment = Readonly<{
  npcId: string;
  compoundId: string;
  sceneSlug: string;
  districtId: PopulationDistrictId;
  approach: Readonly<{ x: number; y: number }>;
}>;

/**
 * Plans stable NPC-to-compound associations only where the existing scene pathfinder
 * confirms a complete route from an authored NPC anchor to the roadside approach.
 * This does not claim a door, interior, tenancy, or live scene ownership.
 */
export function planResidentialHomeAssignments(
  identities: readonly PopulationIdentity[],
  area: NeighborhoodArea,
  route: (from: Readonly<{ x: number; y: number }>, to: Readonly<{ x: number; y: number }>) =>
    readonly Readonly<{ x: number; y: number }>[] | null,
): readonly ResidentialHomeAssignment[] {
  if (!area.districtId || !districtIds.has(area.districtId)) return [];
  const anchors = (area.objects ?? [])
    .filter((object) => object.kind === "npc")
    .map(({ x, y }) => ({ x, y }))
    .filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y));
  if (!anchors.length) return [];

  const reachable = residentialCompoundsForArea(area).flatMap((compound) => {
    const target = compound.roadsideApproach;
    if (!target) return [];
    const verified = anchors.flatMap((anchor) => {
      const path = route(anchor, target);
      if (!path?.length || !path.every((point) =>
        Number.isFinite(point.x) && Number.isFinite(point.y))) return [];
      const end = path[path.length - 1]!;
      if (Math.hypot(end.x - target.x, end.y - target.y) > 0.15) return [];
      const distance = path.reduce((total, point, index) => {
        const previous = path[index - 1] ?? anchor;
        return total + Math.hypot(point.x - previous.x, point.y - previous.y);
      }, 0);
      return [{ distance }];
    }).sort((a, b) => a.distance - b.distance);
    return verified.length ? [{ compound, distance: verified[0]!.distance }] : [];
  }).sort((a, b) => a.compound.id.localeCompare(b.compound.id));

  if (!reachable.length) return [];
  const residents = identities
    .filter((identity) =>
      identity.source === "generated" &&
      identity.homeDistrictId === area.districtId,
    )
    .slice()
    .sort((a, b) =>
      populationSeed(a.id) - populationSeed(b.id) || a.id.localeCompare(b.id),
    );

  return residents.map((identity, index) => {
    const compound = reachable[index % reachable.length]!.compound;
    return {
      npcId: identity.id,
      compoundId: compound.id,
      sceneSlug: compound.sceneSlug,
      districtId: compound.districtId,
      approach: compound.roadsideApproach!,
    };
  });
}
