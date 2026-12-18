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
  /** The facade axis and outward normal are derived from the road beside the footprint. */
  frontage: Readonly<{ axis: "vertical" | "horizontal"; side: -1 | 1 }> | null;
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
    return [{ point, axis: road.axis, side: side as -1 | 1, distance: Math.hypot(point.x - (vertical ? road.offset : obstacle.x), point.y - (vertical ? obstacle.y : road.offset)) }];
  });
  candidates.sort((a, b) => a.distance - b.distance);
  return candidates[0] ?? null;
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
      ...(() => {
        const access = roadsideApproach(area, obstacle);
        return {
          roadsideApproach: access?.point ?? null,
          frontage: access ? { axis: access.axis, side: access.side } : null,
        };
      })(),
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
  /** Dedicated NPC door on the authored compound facade; never the player's entrance. */
  entrance: Readonly<{ x: number; y: number }>;
  entranceIndex: number;
}>;

/**
 * Plans stable NPC-to-compound associations only where the existing scene pathfinder
 * confirms a complete route from an authored NPC anchor to a dedicated door approach.
 * Entrance coordinates are portal descriptors only; a mounted scene must still render the
 * door, authorize entry, and establish independent interior ownership.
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

  const compounds = residentialCompoundsForArea(area)
    .filter((compound) => compound.roadsideApproach && compound.frontage)
    .sort((a, b) => a.id.localeCompare(b.id));
  if (!compounds.length) return [];

  const residents = identities
    .filter((identity) =>
      identity.source === "generated" &&
      identity.homeDistrictId === area.districtId,
    )
    .slice()
    .sort((a, b) =>
      populationSeed(a.id) - populationSeed(b.id) || a.id.localeCompare(b.id),
    );

  const assignments: ResidentialHomeAssignment[] = [];
  const entranceCounts = new Map<string, number>();
  for (const identity of residents) {
    // Select the next reachable compound with available facade capacity.
    for (let offset = 0; offset < compounds.length; offset += 1) {
      const compound = compounds[(assignments.length + offset) % compounds.length]!;
      const frontage = compound.frontage!;
      const frontageLength = frontage.axis === "vertical"
        ? compound.footprint.depth
        : compound.footprint.width;
      const capacity = Math.max(1, Math.floor(Math.max(0, frontageLength - 12) / 8) + 1);
      const entranceIndex = entranceCounts.get(compound.id) ?? 0;
      if (entranceIndex >= capacity) continue;

      const spacing = capacity > 1 ? Math.min(8, (frontageLength - 8) / (capacity - 1)) : 0;
      const offsetAlongFacade = (entranceIndex - (capacity - 1) / 2) * spacing;
      const entrance = frontage.axis === "vertical"
        ? {
            x: compound.position.x + frontage.side * compound.footprint.width / 2,
            y: compound.position.y + offsetAlongFacade,
          }
        : {
            x: compound.position.x + offsetAlongFacade,
            y: compound.position.y + frontage.side * compound.footprint.depth / 2,
          };
      // The NPC stands just outside its own door; the doorway itself remains a portal boundary.
      const approach = frontage.axis === "vertical"
        ? { x: entrance.x + frontage.side * (NEIGHBORHOOD_NPC_STRUCTURE_CLEARANCE + 2), y: entrance.y }
        : { x: entrance.x, y: entrance.y + frontage.side * (NEIGHBORHOOD_NPC_STRUCTURE_CLEARANCE + 2) };

      const verified = anchors.flatMap((anchor) => {
        const path = route(anchor, approach);
        if (!path?.length || !path.every((point) =>
          Number.isFinite(point.x) && Number.isFinite(point.y))) return [];
        const end = path[path.length - 1]!;
        if (Math.hypot(end.x - approach.x, end.y - approach.y) > 0.15) return [];
        const distance = path.reduce((total, point, index) => {
          const previous = path[index - 1] ?? anchor;
          return total + Math.hypot(point.x - previous.x, point.y - previous.y);
        }, 0);
        return [{ distance }];
      }).sort((a, b) => a.distance - b.distance);
      if (!verified.length) continue;

      assignments.push({
        npcId: identity.id,
        compoundId: compound.id,
        sceneSlug: compound.sceneSlug,
        districtId: compound.districtId,
        approach,
        entrance,
        entranceIndex,
      });
      entranceCounts.set(compound.id, entranceIndex + 1);
      break;
    }
  }
  return assignments;
}
