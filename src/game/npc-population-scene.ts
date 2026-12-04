import type { GameTime } from "@/lib/game-time";
import type { PopulationAgent, PopulationRuntime } from "./npc-population-runtime";
import type { PopulationDestination } from "./npc-population-movement";
import { populationLocationOwner } from "./npc-population-location";
import type { VenueFixture } from "@/lib/location-venue-designs";
import type { VenueSceneKind } from "@/lib/venue-scene-resolver";
import type { WalkPoint } from "./grid-walk-path";
import { assignVenueNpcTask, venueNpcTask, type VenueNpcAssignment } from "./npc-population-venue";
import type { NpcActivityIntent } from "./npc-population-needs";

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
  if (
    !agent.location ||
    agent.location.journey ||
    !agent.destination ||
    !agent.effectiveDecision ||
    !samePopulationScene(agent.location.endpoint.destination, scene) ||
    !samePopulationScene(agent.destination, scene)
  )
    return null;
  const task = venueNpcTask(agent.identity, agent.effectiveDecision, args.sceneKind);
  if (!task) return null;
  const assignment = assignVenueNpcTask({ ...args, npc: agent.identity, task });
  return assignment
    ? { scene, activity: agent.effectiveDecision.activity, assignment, startedAt: null }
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
  if (
    !stationAvailable ||
    agent.identity.id !== execution.assignment.npcId ||
    !agent.location ||
    agent.location.journey ||
    !agent.destination ||
    agent.effectiveDecision?.activity !== execution.activity ||
    !samePopulationScene(agent.location.endpoint.destination, execution.scene) ||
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
