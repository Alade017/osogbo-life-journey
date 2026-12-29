import town from "@/data/osogbo-town.json";
import type { NeighborhoodArea, NeighborhoodObstacle } from "./neighborhood-model";
import { NEIGHBORHOOD_NPC_STRUCTURE_CLEARANCE } from "./neighborhood-npc-layout";
import {
  RESIDENTIAL_COMPOUND_HOUSE_WIDTH_RATIO,
  RESIDENTIAL_NPC_DOOR_CENTER_RATIO,
} from "./neighborhood-geometry";
import { populationSeed, type PopulationDistrictId, type PopulationIdentity } from "./npc-population";

/**
 * A residential compound is an existing district-scene compound. Its shared gate is
 * authored by compoundParts on the south facade; frontage resolution only chooses its
 * orientation toward a verified parallel road.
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
  /** Existing compound gate/door facade orientation relative to the south-facing model. */
  frontage: Readonly<{ axis: "horizontal"; side: -1 | 1 }> | null;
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
): Readonly<{
  point: Readonly<{ x: number; y: number }>;
  axis: "horizontal";
  side: -1 | 1;
}> | null {
  const candidates = (area.roads ?? []).flatMap((road) => {
    // compoundParts places its shared gate and house door on the south facade.
    // Only a horizontal road can face that facade without inventing new geometry.
    if (road.axis !== "horizontal") return [];
    const along = obstacle.x;
    if (
      (road.start !== undefined && along < road.start) ||
      (road.end !== undefined && along > road.end)
    ) return [];

    const roadDistance = Math.abs(obstacle.y - road.offset);
    const edgeDistance = roadDistance - obstacle.height / 2;
    if (!Number.isFinite(edgeDistance) || edgeDistance < road.width / 2) return [];

    const side = road.offset < obstacle.y ? -1 : 1;
    const point = {
      x: obstacle.x,
      y: obstacle.y + side * (obstacle.height / 2 + NEIGHBORHOOD_NPC_STRUCTURE_CLEARANCE + 2),
    };
    if (![point.x, point.y].every(Number.isFinite)) return [];
    if ((area.obstacles ?? []).some((other) => other.id !== obstacle.id && containsPoint(other, point)))
      return [];
    return [{ point, axis: road.axis, side: side as -1 | 1, distance: Math.abs(point.y - road.offset) }];
  });
  candidates.sort((a, b) => a.distance - b.distance);
  return candidates[0] ?? null;
}

/**
 * Exposes explicitly residential compound footprints. The shared gate is existing geometry;
 * this record only resolves its orientation and roadside approach.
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


export type ResidentialCompoundAccessGeometry = Readonly<{
  gate: Readonly<{ x: number; y: number }>;
  courtyardApproach: Readonly<{ x: number; y: number }>;
  entrance: Readonly<{ x: number; y: number }>;
}>;

/**
 * Resolve the existing compoundParts gate and NPC doorway in neighbourhood coordinates.
 * The 180-degree renderer rotation mirrors both axes, so the frontage side is applied
 * to the NPC doorway's horizontal offset as well as the south-facing depth offset.
 */
export function residentialCompoundAccessGeometry(
  compound: ResidentialCompoundDefinition,
  sceneUnit: number,
): ResidentialCompoundAccessGeometry | null {
  if (
    !Number.isFinite(sceneUnit) || sceneUnit <= 0 ||
    !compound.frontage ||
    ![compound.position.x, compound.position.y, compound.footprint.width,
      compound.footprint.depth].every(Number.isFinite) ||
    compound.footprint.width <= 0 || compound.footprint.depth <= 0
  ) return null;

  const side = compound.frontage.side;
  const gate = {
    x: compound.position.x,
    y: compound.position.y + side * compound.footprint.depth / 2,
  };
  const courtyardApproach = {
    x: gate.x,
    y: gate.y + side * (NEIGHBORHOOD_NPC_STRUCTURE_CLEARANCE + 6),
  };
  const entrance = {
    x: compound.position.x + side * compound.footprint.width *
      RESIDENTIAL_COMPOUND_HOUSE_WIDTH_RATIO * RESIDENTIAL_NPC_DOOR_CENTER_RATIO,
    y: compound.position.y + side * (0.26 / sceneUnit),
  };
  if (![gate.x, gate.y, courtyardApproach.x, courtyardApproach.y,
    entrance.x, entrance.y].every(Number.isFinite)) return null;
  return { gate, courtyardApproach, entrance };
}


export type ResidentialHomeAssignment = Readonly<{
  npcId: string;
  compoundId: string;
  sceneSlug: string;
  districtId: PopulationDistrictId;
  approach: Readonly<{ x: number; y: number }>;
  /** Shared compound gate; NPC access is separate from the player's private home entry. */
  entrance: Readonly<{ x: number; y: number }>;
  entranceIndex: 0;
}>;

/**
 * Plans stable NPC-to-compound associations only where the existing scene pathfinder
 * confirms a complete route from an authored NPC anchor to the shared roadside approach.
 * The neighbourhood actor handles the second gate-to-door leg; the interior room
 * transition and home-activity execution remain separate adapters.
 */
export function planResidentialHomeAssignments(
  identities: readonly PopulationIdentity[],
  area: NeighborhoodArea,
  route: (from: Readonly<{ x: number; y: number }>, to: Readonly<{ x: number; y: number }>) =>
    readonly Readonly<{ x: number; y: number }>[] | null,
  sceneUnit: number,
  preferredCompoundIds: ReadonlyMap<string, string> = new Map(),
): readonly ResidentialHomeAssignment[] {
  if (!Number.isFinite(sceneUnit) || sceneUnit <= 0) return [];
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
  for (const identity of residents) {
    // Residents may share a household compound and its existing gate.
    const preferredCompoundId = preferredCompoundIds.get(identity.id);
    const candidates = preferredCompoundId
      ? compounds.filter((compound) => compound.id === preferredCompoundId)
      : compounds;
    // A mapped purchase must resolve to its exact authored compound. Never fall
    // back to another lot when that compound is absent from the current scene.
    if (!candidates.length) continue;
    const offset = preferredCompoundId
      ? 0
      : populationSeed(identity.id) % candidates.length;
    for (let step = 0; step < candidates.length; step += 1) {
      const compound = candidates[(offset + step) % candidates.length]!;
      const access = residentialCompoundAccessGeometry(compound, sceneUnit);
      if (!access) continue;
      const { entrance, courtyardApproach: approach } = access;
      const hasVerifiedRoute = (
        path: readonly Readonly<{ x: number; y: number }>[] | null,
        origin: Readonly<{ x: number; y: number }>,
        destination: Readonly<{ x: number; y: number }>,
      ) => {
        if (!path?.length || !path.every((point) =>
          Number.isFinite(point.x) && Number.isFinite(point.y))) return false;
        const start = path[0]!;
        const end = path[path.length - 1]!;
        return Math.hypot(start.x - origin.x, start.y - origin.y) <= 0.15 &&
          Math.hypot(end.x - destination.x, end.y - destination.y) <= 0.15;
      };
      const verified = anchors.some((anchor) => {
        const roadsidePath = route(anchor, approach);
        if (!hasVerifiedRoute(roadsidePath, anchor, approach)) return false;
        // The roadside leg alone is insufficient: verify the compound gate-to-door
        // leg against the same live scene collision/pathfinder before assigning a home.
        const doorPath = route(approach, entrance);
        return hasVerifiedRoute(doorPath, approach, entrance);
      });
      if (!verified) continue;

      assignments.push({
        npcId: identity.id,
        compoundId: compound.id,
        sceneSlug: compound.sceneSlug,
        districtId: compound.districtId,
        approach,
        entrance,
        entranceIndex: 0,
      });
      break;
    }
  }
  return assignments;
}
