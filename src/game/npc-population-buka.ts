import type { PopulationRuntime } from "./npc-population-runtime";
import {
  bukaDoors,
  bukaLocation,
  bukaSpawn,
  bukaStops,
  canWalkInBuka,
  routeInBuka,
  type BukaArea,
  type BukaDoor,
} from "./buka-compound";
import type { WalkPoint } from "./grid-walk-path";
import type { PopulationDestination } from "./npc-population-movement";
import { NEIGHBORHOOD_INTERACTABLE_ZONES } from "./neighborhood-interactions";

export const BUKA_POPULATION_DESTINATION: PopulationDestination = Object.freeze({
  kind: "district",
  districtId: "olaiya",
  locationSlug: null,
  landmarkId: null,
});
export const BUKA_POPULATION_ZONE = Object.freeze({
  landmarkId: "olaiya-buka",
  zoneId: "zone-buka-stall",
  sceneId: bukaLocation.id,
  neighborhoodSlug: "city-centre",
  districtId: "olaiya",
});

const closeTo = (a: WalkPoint, b: WalkPoint) =>
  a.every(Number.isFinite) &&
  b.every(Number.isFinite) &&
  Math.hypot(a[0] - b[0], a[1] - b[1]) <= 0.15;

/** Find a clear, authored walkable staging point near the existing forecourt spawn.
 * Candidate points are derived from the scene walk grid; no extra venue coordinates are authored here.
 */
function nextBukaSpawnPosition(state: PopulationRuntime): WalkPoint | null {
  const occupied = state.agents.flatMap((agent) =>
    agent.bukaVisit?.area === "forecourt" ? [agent.bukaVisit.position] : [],
  );
  const candidates: WalkPoint[] = [bukaSpawn];
  for (let radius = 1; radius <= 4; radius++) {
    for (let x = -radius; x <= radius; x++) {
      for (let z = -radius; z <= radius; z++) {
        if (Math.max(Math.abs(x), Math.abs(z)) !== radius) continue;
        candidates.push([bukaSpawn[0] + x * 0.8, bukaSpawn[1] + z * 0.8]);
      }
    }
  }
  return candidates.find((point) =>
    canWalkInBuka("forecourt", point) &&
    routeInBuka("forecourt", point, bukaDoors.entrance.fromPoint) !== null &&
    occupied.every((other) => Math.hypot(point[0] - other[0], point[1] - other[1]) >= 0.8),
  ) ?? null;
}

/** Buka is a hand-built local scene zone, not a town-grid venue endpoint.
 * A generated Olaiya resident must first reach the authored neighborhood access point;
 * the existing forecourt-to-hall door actor then owns the interior crossing.
 */
export function startBukaPopulationVisit(
  state: PopulationRuntime,
  npcId: string,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === npcId);
  const decisionMinute = agent?.effectiveDecision?.startedAt;
  const zone = NEIGHBORHOOD_INTERACTABLE_ZONES.find(
    (item) => item.id === BUKA_POPULATION_ZONE.zoneId && item.landmarkId === BUKA_POPULATION_ZONE.landmarkId,
  );
  const approach = agent?.venueApproach;
  if (
    !agent ||
    agent.identity.source !== "generated" ||
    agent.identity.homeDistrictId !== "olaiya" ||
    agent.reaction !== "routine" ||
    agent.effectiveDecision?.activity !== "eat" ||
    !Number.isSafeInteger(decisionMinute) ||
    agent.location ||
    agent.venueExecution ||
    agent.neighborhoodReturn?.status === "walking" ||
    agent.bukaVisit ||
    agent.destination?.kind !== "district" ||
    agent.destination.districtId !== BUKA_POPULATION_DESTINATION.districtId ||
    agent.destination.locationSlug !== null ||
    agent.destination.landmarkId !== null ||
    !zone ||
    !approach ||
    approach.status !== "arrived" ||
    approach.sceneSlug !== BUKA_POPULATION_ZONE.neighborhoodSlug ||
    approach.landmarkId !== BUKA_POPULATION_ZONE.landmarkId ||
    approach.decisionMinute !== decisionMinute ||
    ![approach.position.x, approach.position.y].every(Number.isFinite) ||
    Math.hypot(
      approach.position.x - zone.accessPoint.x,
      approach.position.y - zone.accessPoint.y,
    ) > 0.35 ||
    state.agents.filter((item) => item.bukaVisit).length >=
      bukaStops.hall.filter((stop) => stop.kind === "table").length ||
    !canWalkInBuka("forecourt", bukaSpawn)
  )
    return state;
  const spawnPosition = nextBukaSpawnPosition(state);
  if (!spawnPosition) return state;
  const visit = {
    area: "forecourt" as const,
    position: spawnPosition,
    decisionMinute: decisionMinute!,
  };
  return {
    ...state,
    agents: state.agents.map((item) =>
      item === agent
        ? { ...item, destination: BUKA_POPULATION_DESTINATION, bukaVisit: visit }
        : item,
    ),
  };
}

/** Save only actor-reported positions that are walkable in the currently owned area. */
export function confirmBukaPopulationPosition(
  state: PopulationRuntime,
  npcId: string,
  area: BukaArea,
  position: WalkPoint,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === npcId);
  const visit = agent?.bukaVisit;
  if (
    !agent ||
    !visit ||
    visit.area !== area ||
    !position.every(Number.isFinite) ||
    !canWalkInBuka(area, position) ||
    (visit.position[0] === position[0] && visit.position[1] === position[1])
  )
    return state;
  return {
    ...state,
    agents: state.agents.map((item) =>
      item === agent ? { ...item, bukaVisit: { ...visit, position } } : item,
    ),
  };
}

/** Transfer local ownership only after the actor reaches the authored doorway.
 * The destination point is the authored opposite side of that same door.
 */
export function confirmBukaPopulationDoorCrossing(
  state: PopulationRuntime,
  npcId: string,
  doorId: BukaDoor,
  position: WalkPoint,
  direction: "forward" | "reverse" = "forward",
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === npcId);
  const visit = agent?.bukaVisit;
  const door = bukaDoors[doorId];
  const fromArea = direction === "forward" ? door.from : door.to;
  const toArea = direction === "forward" ? door.to : door.from;
  const fromPoint = direction === "forward" ? door.fromPoint : door.toPoint;
  const toPoint = direction === "forward" ? door.toPoint : door.fromPoint;
  if (
    !agent ||
    !visit ||
    visit.area !== fromArea ||
    !closeTo(position, fromPoint) ||
    !closeTo(visit.position, fromPoint) ||
    !canWalkInBuka(toArea, toPoint)
  )
    return state;
  return {
    ...state,
    agents: state.agents.map((item) =>
      item === agent ? { ...item, bukaVisit: { ...visit, area: toArea, position: toPoint } } : item,
    ),
  };
}

/** Clear local ownership only after the resident has returned to the forecourt spawn. */
export function finishBukaPopulationVisit(
  state: PopulationRuntime,
  npcId: string,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === npcId);
  if (
    !agent?.bukaVisit ||
    agent.bukaVisit.area !== "forecourt" ||
    !closeTo(agent.bukaVisit.position, bukaSpawn)
  )
    return state;
  return {
    ...state,
    agents: state.agents.map((item) =>
      item === agent
        ? {
            ...item,
            bukaVisit: undefined,
            venueExecution: undefined,
            venuePosition: undefined,
            venueApproach: undefined,
            diningMealProgress: undefined,
          }
        : item,
    ),
  };
}

