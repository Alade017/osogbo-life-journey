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

/**
 * Exposes only explicitly authored residential compound footprints as stable, district-scoped
 * records. Decorative/unclassified compounds are excluded. No coordinates are converted between
 * scene systems and no unverified door is inferred.
 */
function roadsideApproach(
  area: NeighborhoodArea,
  obstacle: NeighborhoodObstacle,
): Readonly<{ x: number; y: number }> | null {
  const candidates = (area.roads ?? []).map((road) => {
    if (road.axis === "vertical") {
      const side = road.offset < obstacle.x ? -1 : 1;
      return {
        point: {
          x: obstacle.x + side * (obstacle.width / 2 + 12),
          y: obstacle.y,
        },
        distance: Math.abs(road.offset - obstacle.x),
      };
    }
    const side = road.offset < obstacle.y ? -1 : 1;
    return {
      point: {
        x: obstacle.x,
        y: obstacle.y + side * (obstacle.height / 2 + 12),
      },
      distance: Math.abs(road.offset - obstacle.y),
    };
  }).filter(({ point, distance }) =>
    Number.isFinite(distance) && [point.x, point.y].every(Number.isFinite),
  );
  candidates.sort((a, b) => a.distance - b.distance);
  return candidates[0]?.point ?? null;
}

/**
 * Exposes explicitly classified residential footprints. The roadside point is only a
 * deterministic navigation candidate, not proof of a door or a walkable entrance.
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
