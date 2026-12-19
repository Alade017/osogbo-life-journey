import type { PopulationRuntime } from "./npc-population-runtime";
import {
  POPULATION_COOK_DURATION,
  runtimeCookNpcMeal,
  type PopulationCookingCompletion,
  type PopulationRecipe,
} from "./npc-population-cooking";
import type { NpcResidentialCookingStation } from "./npc-population-residential-interior";
import { samePopulationScene } from "./npc-population-scene";
import { eligibleDiningMeal } from "./npc-population-dining-observer";

export type ResidentialCookingAssignment = Readonly<{
  npcId: string;
  station: NpcResidentialCookingStation;
  recipe: PopulationRecipe;
  decisionMinute: number;
}>;

export type ResidentialCookingProgress = Readonly<{
  session: string;
  residenceId: string;
  stationId: string;
  decisionMinute: number;
  startedMinute: number;
  lastMinute: number;
  verifiedMinutes: number;
}>;

export type ResidentialCookingObservation = Readonly<{
  session: string;
  minute: number;
  station: NpcResidentialCookingStation;
  /** Actual actor hip anchor in the mounted room, not the navigation approach in world space. */
  anchor: readonly [number, number, number];
  facing: number;
  pose: "cook" | "walk" | "idle";
  stationAvailable: boolean;
  reservedForNpcId: string | null;
  active: boolean;
}>;

const runtimeMinute = (state: PopulationRuntime) =>
  (state.time.day - 1) * 1440 + state.time.hour * 60 + state.time.minute;

export function clearResidentialCookingProgress(
  state: PopulationRuntime,
  npcId: string,
  session: string,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === npcId);
  if (!agent?.residentialCookingProgress ||
      agent.residentialCookingProgress.session !== session) return state;
  return {
    ...state,
    agents: state.agents.map((item) => item === agent
      ? { ...item, residentialCookingProgress: undefined }
      : item),
  };
}

/**
 * Cooking is credited only from consecutive observations of the mounted actor at
 * the authorized stove. This adds a meal to NPC-owned inventory; it does not feed
 * the NPC or change hunger. Eating remains a separate verified activity.
 */
export function observeResidentialCooking(
  state: PopulationRuntime,
  assignment: ResidentialCookingAssignment,
  observation: ResidentialCookingObservation,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === assignment.npcId);
  const decision = agent?.effectiveDecision;
  const visit = agent?.residentialVisit;
  const station = observation.station;
  const planned = assignment.station;
  const now = runtimeMinute(state);
  const expectedSession = `${planned.residenceId}:${assignment.npcId}:${assignment.decisionMinute}:${planned.id}:${assignment.recipe.mealId}`;
  const valid =
    !!agent &&
    agent.identity.source === "generated" &&
    !!visit &&
    visit.phase === "inside" &&
    visit.residenceId === planned.residenceId &&
    visit.districtId === planned.scene.districtId &&
    !!agent.location &&
    !agent.location.journey &&
    !!agent.destination &&
    samePopulationScene(agent.location.endpoint.destination, planned.scene) &&
    samePopulationScene(agent.destination, planned.scene) &&
    samePopulationScene(station.scene, planned.scene) &&
    !!decision &&
    (decision.activity === "prepare" ||
      (decision.activity === "eat" && !eligibleDiningMeal(agent))) &&
    decision.startedAt === assignment.decisionMinute &&
    observation.minute === now &&
    observation.session === expectedSession &&
    observation.active &&
    observation.pose === "cook" &&
    observation.stationAvailable &&
    observation.reservedForNpcId === assignment.npcId &&
    station.id === planned.id &&
    station.residenceId === planned.residenceId &&
    station.furnitureType === "stove" &&
    planned.furnitureType === "stove" &&
    station.authorizedNpcIds.includes(assignment.npcId) &&
    planned.authorizedNpcIds.includes(assignment.npcId) &&
    station.anchor.every(Number.isFinite) &&
    planned.anchor.every(Number.isFinite) &&
    observation.anchor.every(Number.isFinite) &&
    Math.hypot(...observation.anchor.map((value, index) => value - planned.anchor[index]!)) <= 0.12 &&
    Math.hypot(...station.anchor.map((value, index) => value - planned.anchor[index]!)) <= 0.001 &&
    Number.isFinite(observation.facing) &&
    Number.isFinite(station.facing) &&
    Math.abs(Math.atan2(
      Math.sin(observation.facing - station.facing),
      Math.cos(observation.facing - station.facing),
    )) <= 0.15 &&
    agent.reaction !== "safety" &&
    agent.reaction !== "closure";

  if (!valid || !agent || !decision) {
    return clearResidentialCookingProgress(state, assignment.npcId, observation.session);
  }

  const anotherOwner = state.agents.some((other) =>
    other !== agent &&
    other.residentialCookingProgress?.residenceId === station.residenceId &&
    other.residentialCookingProgress.stationId === station.id &&
    other.residentialCookingProgress.lastMinute >= now - 1,
  );
  if (anotherOwner) {
    return clearResidentialCookingProgress(state, assignment.npcId, observation.session);
  }

  const previous = agent.residentialCookingProgress;
  const matching = previous?.session === observation.session &&
    previous.residenceId === station.residenceId &&
    previous.stationId === station.id &&
    previous.decisionMinute === decision.startedAt;
  if (matching && previous.lastMinute === now) return state;
  const continuous = matching && previous.lastMinute === now - 1;
  const progress: ResidentialCookingProgress = {
    session: observation.session,
    residenceId: station.residenceId,
    stationId: station.id,
    decisionMinute: decision.startedAt,
    startedMinute: continuous ? previous.startedMinute : now,
    lastMinute: now,
    verifiedMinutes: continuous ? previous.verifiedMinutes + 1 : 0,
  };

  const next = {
    ...state,
    agents: state.agents.map((item) => item === agent
      ? { ...item, residentialCookingProgress: progress }
      : item),
  };
  if (progress.verifiedMinutes < POPULATION_COOK_DURATION) return next;

  const evidence: PopulationCookingCompletion = {
    scene: station.scene,
    stationId: station.id,
    furnitureType: station.furnitureType,
    authorizedKitchen: station.authorizedNpcIds.includes(assignment.npcId),
    stationAvailable: observation.stationAvailable,
    completed: true,
    decisionMinute: assignment.decisionMinute,
    startedMinute: progress.startedMinute,
    completedMinute: now,
    verifiedMinutes: progress.verifiedMinutes,
  };
  const completion = runtimeCookNpcMeal(next, assignment.npcId, assignment.recipe, evidence);
  if (!completion.accepted) {
    return clearResidentialCookingProgress(next, assignment.npcId, observation.session);
  }
  return clearResidentialCookingProgress(completion.state, assignment.npcId, observation.session);
}
