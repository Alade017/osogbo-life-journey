import type { PopulationRuntime } from "./npc-population-runtime";
import {
  bukaDoors,
  bukaLocation,
  bukaSpawn,
  canWalkInBuka,
  type BukaArea,
  type BukaDoor,
} from "./buka-compound";
import type { WalkPoint } from "./grid-walk-path";
import type { PopulationDestination } from "./npc-population-movement";

export const BUKA_POPULATION_DESTINATION: PopulationDestination = Object.freeze({
  kind: "district",
  districtId: "olaiya",
  locationSlug: null,
  landmarkId: null,
});

const closeTo = (a: WalkPoint, b: WalkPoint) =>
  a.every(Number.isFinite) &&
  b.every(Number.isFinite) &&
  Math.hypot(a[0] - b[0], a[1] - b[1]) <= 0.15;

/** Buka is a local scene zone, not a road-grid venue endpoint.
 * Only generated Olaiya residents with a live eat decision can claim it.
 */
export function startBukaPopulationVisit(
  state: PopulationRuntime,
  npcId: string,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === npcId);
  const decisionMinute = agent?.effectiveDecision?.startedAt;
  if (
    !agent ||
    agent.identity.source !== "generated" ||
    agent.identity.homeDistrictId !== "olaiya" ||
    agent.reaction !== "routine" ||
    agent.effectiveDecision?.activity !== "eat" ||
    !Number.isSafeInteger(decisionMinute) ||
    agent.location ||
    agent.venueExecution ||
    agent.neighborhoodReturn ||
    agent.destination?.kind !== "district" ||
    agent.destination.districtId !== BUKA_POPULATION_DESTINATION.districtId ||
    agent.destination.locationSlug !== null ||
    agent.destination.landmarkId !== null ||
    state.agents.some((item) => item.bukaVisit) ||
    !canWalkInBuka("forecourt", bukaSpawn)
  )
    return state;
  const visit = {
    area: "forecourt" as const,
    position: bukaSpawn,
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
            diningMealProgress: undefined,
          }
        : item,
    ),
  };
}

/** The local zone is tied to the existing landmark, never a fabricated location slug. */
export const BUKA_POPULATION_ZONE = Object.freeze({
  landmarkId: "olaiya-buka",
  sceneId: bukaLocation.id,
  districtId: "olaiya",
});
