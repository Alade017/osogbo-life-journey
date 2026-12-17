import type { PopulationRuntime } from "./npc-population-runtime";
import type { ResidentialRestAssignment, ResidentialRestStation } from "./npc-population-residential-rest";
import { samePopulationScene } from "./npc-population-scene";
import { recoverVerifiedNpcRestEnergy } from "./npc-population-needs";

export type ResidentialRestProgress = Readonly<{
  session: string;
  residenceId: string;
  stationId: string;
  activity: "sleep" | "rest";
  decisionMinute: number;
  startedMinute: number;
  lastMinute: number;
  verifiedMinutes: number;
}>;
export type ResidentialRestObservation = Readonly<{
  session: string;
  minute: number;
  station: ResidentialRestStation;
  /** Actual hip anchor in the mounted residential scene, not the approach point. */
  anchor: readonly [number, number, number];
  facing: number;
  pose: "sleep" | "rest" | "lie_down" | "wake" | "walk" | "idle";
  stationAvailable: boolean;
  reservedForNpcId: string | null;
  active: boolean;
}>;
const minute = (state: PopulationRuntime) =>
  (state.time.day - 1) * 1440 + state.time.hour * 60 + state.time.minute;
const distance = (a: readonly number[], b: readonly number[]) =>
  Math.hypot(...a.map((value,index) => value - b[index]!));

export function clearResidentialRestProgress(state: PopulationRuntime, npcId: string, session: string): PopulationRuntime {
  const agent = state.agents.find(item => item.identity.id === npcId);
  if (!agent?.residentialRestProgress || agent.residentialRestProgress.session !== session) return state;
  return { ...state, agents: state.agents.map(item => item === agent ? { ...item, residentialRestProgress: undefined } : item) };
}

/** Credit a single verified minute only between two consecutive valid observations.
 * Mounted adapters must call clear on interruption/unmount and reserve real furniture.
 * A district match, approach arrival, animation request or skipped time is insufficient.
 */
export function observeResidentialRest(
  state: PopulationRuntime,
  assignment: ResidentialRestAssignment,
  observation: ResidentialRestObservation,
): PopulationRuntime {
  const npcId = assignment.npcId;
  const agent = state.agents.find(item => item.identity.id === npcId);
  const decision = agent?.effectiveDecision;
  const station = observation.station;
  const planned = assignment.station;
  const visit = agent?.residentialVisit;
  const now = minute(state);
  if (!agent || agent.identity.source !== "generated" ||
      !visit || visit.phase !== "inside" || visit.residenceId !== planned.residenceId ||
      (planned.scene.kind === "district" && visit.districtId !== planned.scene.districtId) ||
      !agent.location || agent.location.journey ||
      !agent.destination || !samePopulationScene(agent.location.endpoint.destination, planned.scene) ||
      !samePopulationScene(agent.destination, planned.scene) || !samePopulationScene(station.scene, planned.scene) ||
      !decision || decision.activity !== assignment.activity || decision.startedAt !== assignment.decisionMinute ||
      agent.reaction === "safety" || agent.reaction === "closure" || now < decision.startedAt ||
      !observation.active || observation.minute !== now || !observation.session.trim() ||
      !observation.stationAvailable || observation.reservedForNpcId !== npcId ||
      !station.id.trim() || !station.residenceId.trim() || station.id !== planned.id || station.residenceId !== planned.residenceId ||
      !station.authorizedNpcIds.includes(npcId) || !planned.authorizedNpcIds.includes(npcId) ||
      station.kind !== planned.kind || station.access !== planned.access ||
      (assignment.activity === "sleep" ? station.kind !== "bed" || station.access !== "private" : station.kind !== "seat") ||
      observation.pose !== assignment.activity ||
      !observation.anchor.every(Number.isFinite) || !station.anchor.every(Number.isFinite) || !planned.anchor.every(Number.isFinite) ||
      distance(observation.anchor, station.anchor) > 0.15 || distance(station.anchor, planned.anchor) > 0.001 ||
      !Number.isFinite(observation.facing) || !Number.isFinite(station.facing) || !Number.isFinite(planned.facing) ||
      Math.abs(Math.atan2(Math.sin(station.facing-planned.facing),Math.cos(station.facing-planned.facing))) > 0.001 ||
      Math.abs(Math.atan2(Math.sin(observation.facing-station.facing),Math.cos(observation.facing-station.facing))) > 0.15)
    return clearResidentialRestProgress(state, npcId, observation.session);
  // A reservation claim from a second actor cannot override another active station occupant.
  if (state.agents.some(other => other !== agent && other.residentialRestProgress?.stationId === station.id &&
      other.residentialRestProgress.residenceId === station.residenceId &&
      other.residentialRestProgress.lastMinute >= now - 1))
    return clearResidentialRestProgress(state, npcId, observation.session);
  const previous = agent.residentialRestProgress;
  const matching = previous?.session === observation.session && previous.stationId === station.id &&
    previous.residenceId === station.residenceId && previous.activity === assignment.activity &&
    previous.decisionMinute === decision.startedAt;
  if (matching && previous.lastMinute === now) return state;
  const continuous = matching && previous.lastMinute === now - 1;
  // High-water mark survives interruption, remount and backward clock corrections.
  const credit = continuous && now > (agent.lastVerifiedRestEnergyMinute ?? -1);
  const progress: ResidentialRestProgress = {
    session: observation.session, stationId: station.id, residenceId: station.residenceId,
    activity: assignment.activity, decisionMinute: decision.startedAt,
    startedMinute: continuous ? previous.startedMinute : now,
    lastMinute: now, verifiedMinutes: continuous ? previous.verifiedMinutes + 1 : 0,
  };
  const needs = credit ? recoverVerifiedNpcRestEnergy(agent.needs, assignment.activity, 1) : agent.needs;
  return { ...state, agents: state.agents.map(item => item === agent ? {
    ...item, needs, residentialRestProgress: progress,
    lastVerifiedRestEnergyMinute: credit ? now : agent.lastVerifiedRestEnergyMinute,
  } : item) };
}
