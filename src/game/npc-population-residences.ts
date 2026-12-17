import town from "@/data/osogbo-town.json";
import type { NeighborhoodArea, NeighborhoodObstacle } from "./neighborhood-model";
import type { PopulationDistrictId } from "./npc-population";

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
      ? { x: obstacle.x + side * (obstacle.width / 2 + 12), y: obstacle.y }
      : { x: obstacle.x, y: obstacle.y + side * (obstacle.height / 2 + 12) };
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
