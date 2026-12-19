import type { PopulationRuntime } from "./npc-population-runtime";
import { eligibleDiningMeal } from "./npc-population-dining-observer";
import { runtimeConsumeNpcMeal } from "./npc-population-consumption";
import type { ResidentialRestStation } from "./npc-population-residential-rest";
import { samePopulationScene } from "./npc-population-scene";

export type ResidentialMealAssignment = Readonly<{
  npcId: string;
  station: ResidentialRestStation;
  itemId: string;
  decisionMinute: number;
}>;

export type ResidentialMealProgress = Readonly<{
  session: string;
  residenceId: string;
  stationId: string;
  itemId: string;
  decisionMinute: number;
  startedMinute: number;
  lastMinute: number;
  verifiedMinutes: number;
}>;

export type ResidentialMealObservation = Readonly<{
  session: string;
  minute: number;
  station: ResidentialRestStation;
  anchor: readonly [number, number, number];
  facing: number;
  pose: "eat" | "walk" | "idle";
  stationAvailable: boolean;
  reservedForNpcId: string | null;
  active: boolean;
}>;

const runtimeMinute = (state: PopulationRuntime) =>
  (state.time.day - 1) * 1440 + state.time.hour * 60 + state.time.minute;

export function clearResidentialMealProgress(
  state: PopulationRuntime,
  npcId: string,
  session: string,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === npcId);
  if (!agent?.residentialMealProgress || agent.residentialMealProgress.session !== session)
    return state;
  return {
    ...state,
    agents: state.agents.map((item) => item === agent
      ? { ...item, residentialMealProgress: undefined }
      : item),
  };
}

/** Consume only an already prepared NPC-owned meal after uninterrupted eating at an authored seat. */
export function observeResidentialMeal(
  state: PopulationRuntime,
  assignment: ResidentialMealAssignment,
  observation: ResidentialMealObservation,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === assignment.npcId);
  const decision = agent?.effectiveDecision;
  const visit = agent?.residentialVisit;
  const station = observation.station;
  const planned = assignment.station;
  const now = runtimeMinute(state);
  const expectedSession = `${planned.residenceId}:${assignment.npcId}:${assignment.decisionMinute}:${planned.id}:${assignment.itemId}`;
  const meal = agent ? eligibleDiningMeal(agent) : undefined;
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
    decision.activity === "eat" &&
    decision.startedAt === assignment.decisionMinute &&
    !!meal &&
    meal.itemId === assignment.itemId &&
    observation.minute === now &&
    observation.session === expectedSession &&
    observation.active &&
    observation.pose === "eat" &&
    observation.stationAvailable &&
    observation.reservedForNpcId === assignment.npcId &&
    station.id === planned.id &&
    station.residenceId === planned.residenceId &&
    station.kind === "seat" &&
    planned.kind === "seat" &&
    station.access === "shared" &&
    planned.access === "shared" &&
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
    agent.needs.hunger < 100 &&
    agent.reaction !== "safety" &&
    agent.reaction !== "closure";

  if (!valid || !agent || !decision || !meal?.mealEffect) {
    return clearResidentialMealProgress(state, assignment.npcId, observation.session);
  }

  const anotherOwner = state.agents.some((other) =>
    other !== agent &&
    other.residentialMealProgress?.residenceId === station.residenceId &&
    other.residentialMealProgress.stationId === station.id &&
    other.residentialMealProgress.lastMinute >= now - 1,
  );
  if (anotherOwner) {
    return clearResidentialMealProgress(state, assignment.npcId, observation.session);
  }

  const previous = agent.residentialMealProgress;
  const matching = previous?.session === observation.session &&
    previous.residenceId === station.residenceId &&
    previous.stationId === station.id &&
    previous.itemId === assignment.itemId &&
    previous.decisionMinute === decision.startedAt;
  if (matching && previous.lastMinute === now) return state;
  const continuous = matching && previous.lastMinute === now - 1;
  const progress: ResidentialMealProgress = {
    session: observation.session,
    residenceId: station.residenceId,
    stationId: station.id,
    itemId: assignment.itemId,
    decisionMinute: decision.startedAt,
    startedMinute: continuous ? previous.startedMinute : now,
    lastMinute: now,
    verifiedMinutes: continuous ? previous.verifiedMinutes + 1 : 0,
  };
  const next = {
    ...state,
    agents: state.agents.map((item) => item === agent
      ? { ...item, residentialMealProgress: progress }
      : item),
  };
  if (progress.verifiedMinutes < meal.mealEffect.durationMinutes) return next;

  const completion = runtimeConsumeNpcMeal(next, assignment.npcId, {
    scene: station.scene,
    itemId: assignment.itemId,
    decisionMinute: assignment.decisionMinute,
    startedMinute: progress.startedMinute,
    completedMinute: now,
    verifiedMinutes: progress.verifiedMinutes,
    completed: true,
    stationAvailable: observation.stationAvailable,
  });
  return clearResidentialMealProgress(completion.state, assignment.npcId, observation.session);
}
