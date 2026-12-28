import { ojaObaStalls } from "./oja-oba-market";
import type { GameTime } from "@/lib/game-time";
import type { PopulationAgent, PopulationRuntime } from "./npc-population-runtime";
import type { PopulationDestination } from "./npc-population-movement";
import { populationLocationOwner } from "./npc-population-location";
import type { VenueFixture } from "@/lib/location-venue-designs";
import type { VenueSceneKind } from "@/lib/venue-scene-resolver";
import type { WalkPoint } from "./grid-walk-path";
import { assignVenueNpcTask, populationVenueExecutionSupported, venueNpcTask, type VenueNpcAssignment } from "./npc-population-venue";
import { populationActivityAt, populationRoutineOffset } from "./npc-population-routine";
import { consumeVerifiedNpcWorkEnergy, type NpcActivityIntent } from "./npc-population-needs";

export function samePopulationScene(a: PopulationDestination, b: PopulationDestination): boolean {
  return (
    a.kind === b.kind &&
    a.districtId === b.districtId &&
    a.locationSlug === b.locationSlug &&
    a.landmarkId === b.landmarkId
  );
}

/** A scene roster is derived from confirmed ownership, never from an intended destination. */
export function populationSceneAgents(
  runtime: PopulationRuntime,
  scene: PopulationDestination,
): readonly PopulationAgent[] {
  return runtime.agents.filter((agent) => {
    const owner = agent.location && populationLocationOwner(agent.location, runtime.time);
    return owner && samePopulationScene(owner, scene);
  });
}

export type PopulationVenueExecution = Readonly<{
  scene: PopulationDestination;
  activity: NpcActivityIntent;
  assignment: VenueNpcAssignment;
  startedAt: number | null;
  decisionMinute?: number | undefined;
  progress?: VenueActivityProgress | undefined;
}>;
const minute = (time: GameTime) => (time.day - 1) * 1440 + time.hour * 60 + time.minute;

/** Only arrived agents with a matching effective decision may reserve a station.
 * Existing player and authored NPC reservations must be supplied by the scene adapter.
 */
export function planPopulationVenueExecution(args: {
  agent: PopulationAgent;
  scene: PopulationDestination;
  sceneKind: VenueSceneKind;
  fixtures: readonly VenueFixture[];
  position: WalkPoint;
  reservedFixtureIds: ReadonlySet<string>;
  occupiedTargets: readonly WalkPoint[];
  approach: (from: WalkPoint, fixture: VenueFixture) => readonly WalkPoint[] | null;
}): PopulationVenueExecution | null {
  const { agent, scene } = args;
  const localBukaOwner =
    !!agent.bukaVisit &&
    scene.kind === "district" &&
    scene.districtId === "olaiya" &&
    !scene.locationSlug &&
    !scene.landmarkId;
  if (
    agent.reaction === "safety" || agent.reaction === "closure" ||
    (!agent.location && !localBukaOwner) ||
    agent.location?.journey ||
    !agent.destination ||
    !agent.effectiveDecision ||
    (agent.location && !samePopulationScene(agent.location.endpoint.destination, scene)) ||
    !samePopulationScene(agent.destination, scene)
  )
    return null;
  if (!populationVenueExecutionSupported(args.sceneKind)) return null;
  const task = venueNpcTask(agent.identity, agent.effectiveDecision, args.sceneKind);
  if (!task) return null;
  const fixtures = args.sceneKind === "ojaObaMarket" && agent.effectiveDecision.activity === "shop"
    ? args.fixtures.filter((fixture) => ojaObaStalls.some((stall) => stall.id === fixture.id))
    : args.fixtures;
  const assignment = assignVenueNpcTask({ ...args, fixtures, npc: agent.identity, task });
  return assignment
    ? { scene, activity: agent.effectiveDecision.activity, assignment, startedAt: null, decisionMinute: agent.effectiveDecision.startedAt }
    : null;
}

/** No completion, money, or need recovery is inferred from an animation or a planned route. */
export function confirmPopulationVenueArrival(
  execution: PopulationVenueExecution,
  agent: PopulationAgent,
  position: WalkPoint,
  time: GameTime,
  stationAvailable: boolean,
): PopulationVenueExecution | null {
  const localBukaOwner =
    agent.bukaVisit?.area === "hall" &&
    execution.scene.kind === "district" &&
    execution.scene.districtId === "olaiya" &&
    !execution.scene.locationSlug &&
    !execution.scene.landmarkId;
  if (
    !stationAvailable ||
    agent.reaction === "safety" || agent.reaction === "closure" ||
    agent.identity.id !== execution.assignment.npcId ||
    (!agent.location && !localBukaOwner) ||
    agent.location?.journey ||
    !agent.destination ||
    agent.effectiveDecision?.activity !== execution.activity ||
    (execution.decisionMinute !== undefined && agent.effectiveDecision.startedAt !== execution.decisionMinute) ||
    (agent.location && !samePopulationScene(agent.location.endpoint.destination, execution.scene)) ||
    !samePopulationScene(agent.destination, execution.scene)
  )
    return null;
  const target = execution.assignment.target;
  if (
    !position.every(Number.isFinite) ||
    Math.hypot(position[0] - target[0], position[1] - target[1]) > 0.15
  )
    return execution.startedAt === null ? execution : { ...execution, startedAt: null };
  return execution.startedAt !== null ? execution : { ...execution, startedAt: minute(time) };
}

/** Stable execution identity: arrival/progress snapshots may change without
 * invalidating the original route. Newly planned decisions carry a timestamp. */
export function sameVenueExecution(a: PopulationVenueExecution, b: PopulationVenueExecution): boolean {
  return a.activity === b.activity && a.decisionMinute === b.decisionMinute &&
    a.assignment.npcId === b.assignment.npcId && a.assignment.fixtureId === b.assignment.fixtureId &&
    samePopulationScene(a.scene,b.scene) &&
    a.assignment.target[0] === b.assignment.target[0] && a.assignment.target[1] === b.assignment.target[1];
}

export type VenueActivityProgress = Readonly<{
  session: string;
  lastObservedMinute: number;
  verifiedMinutes: number;
  requiredMinutes: number;
  deadlineMinute: number;
}>;

export type VenueActivityCompletion = Readonly<{
  id: string;
  scene: PopulationDestination;
  fixtureId: string;
  activity: NpcActivityIntent;
  verifiedMinutes: number;
  completedMinute: number;
}>;

/** Observe a mounted actor once per game minute. Only consecutive observations in
 * the same mount session count; clock jumps and interruptions never grant time.
 * Completion covers the remaining scheduled activity window, not an entire shift.
 */
export function observePopulationVenueActivity(
  state: PopulationRuntime,
  execution: PopulationVenueExecution,
  observation: Readonly<{
    session: string;
    minute: number;
    position: WalkPoint;
    stationAvailable: boolean;
  }>,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === execution.assignment.npcId);
  const current = agent?.venueExecution;
  const now = minute(state.time);
  if (!agent || !current || !sameVenueExecution(current, execution) ||
      current.startedAt === null || now !== observation.minute) return state;
  const id = JSON.stringify([agent.identity.id, current.scene.landmarkId, current.assignment.fixtureId,
    current.activity, current.startedAt]);
  if (agent.lastVenueCompletion?.id === id) return state;
  const valid = confirmPopulationVenueArrival(current, agent, observation.position, state.time, observation.stationAvailable);
  const block = populationActivityAt(agent.identity, state.time);
  const replace = (next: PopulationAgent): PopulationRuntime => ({
    ...state,
    agents: state.agents.map((item) => item === agent ? next : item),
  });
  const previous = current.progress;
  if (!valid || valid.startedAt === null || !block || block.activity !== current.activity) {
    return previous ? replace({ ...agent, venueExecution: { ...current, progress: { ...previous,
      session: "", lastObservedMinute: now, verifiedMinutes: 0 } } }) : state;
  }
  // The final observable minute belongs to the current block, before the next decision takes effect.
  const deadline = (state.time.day - 1) * 1440 + Math.min(1439, block.end - populationRoutineOffset(agent.identity) - 1);
  if (deadline <= now && !previous) return state;
  if (previous && previous.session === observation.session && previous.lastObservedMinute === now) return state;
  const consecutive = previous?.session === observation.session && previous.lastObservedMinute === now - 1 &&
    previous.deadlineMinute === deadline;
  const progress: VenueActivityProgress = {
    session: observation.session,
    lastObservedMinute: now,
    verifiedMinutes: consecutive ? previous.verifiedMinutes + 1 : 0,
    requiredMinutes: previous?.deadlineMinute === deadline ? previous.requiredMinutes : Math.max(1, deadline - now),
    deadlineMinute: deadline,
  };
  const chargeWorkEnergy =
    consecutive && previous && current.activity === "work" &&
    now > (agent.lastVerifiedWorkEnergyMinute ?? -1);
  const next = {
    ...agent,
    needs: chargeWorkEnergy ? consumeVerifiedNpcWorkEnergy(agent.needs, 1) : agent.needs,
    lastVerifiedWorkEnergyMinute: chargeWorkEnergy ? now : agent.lastVerifiedWorkEnergyMinute,
    venueExecution: { ...current, progress },
  };
  if (now !== deadline || progress.verifiedMinutes < progress.requiredMinutes) return replace(next);
  return replace({ ...next, lastVenueCompletion: {
    id, scene: current.scene, fixtureId: current.assignment.fixtureId, activity: current.activity,
    verifiedMinutes: progress.verifiedMinutes, completedMinute: now,
  } });
}
