import type { PopulationRuntime, PopulationAgent } from "./npc-population-runtime";
import type { PopulationScenePortal } from "./npc-population-portal";
import {
  samePopulationScene,
  planPopulationVenueExecution,
  confirmPopulationVenueArrival,
  type PopulationVenueExecution,
} from "./npc-population-scene";
import type { WalkPoint } from "./grid-walk-path";
import type { VenueFixture } from "@/lib/location-venue-designs";
import type { VenueSceneKind } from "@/lib/venue-scene-resolver";
import { resolvePopulationDestination } from "./npc-population-movement";
import { decideNpcActivity } from "./npc-population-needs";

type Navigation = {
  canWalk: (point: WalkPoint) => boolean;
  approach: (from: WalkPoint, fixture: VenueFixture) => readonly WalkPoint[] | null;
};
const distance = (a: WalkPoint, b: WalkPoint) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Initial population placement, NOT a journey or a portal transfer. Only previously
 * unlocated local identities with the correct scheduled destination are eligible.
 * One actor per pilot venue; existing owners cannot be overwritten.
 */
export function initializePopulationVenue(
  state: PopulationRuntime,
  args: {
    portal: PopulationScenePortal;
    kind: VenueSceneKind;
    fixtures: readonly VenueFixture[];
    navigation: Navigation;
    isActive: (slug: string) => boolean;
    occupied: readonly WalkPoint[];
    reservedFixtureIds: ReadonlySet<string>;
  },
): PopulationRuntime {
  const { portal, navigation } = args;
  const scene = portal.interior;
  if (
    !scene.locationSlug ||
    !args.isActive(scene.locationSlug) ||
    !navigation.canWalk(portal.entry) ||
    args.occupied.some((point) => distance(point, portal.entry) < 0.8) ||
    state.agents.some(
      (agent) =>
        (agent.location && samePopulationScene(agent.location.endpoint.destination, scene)) ||
        agent.neighborhoodReturn?.sceneSlug === scene.locationSlug,
    )
  )
    return state;
  for (const agent of state.agents) {
    if (agent.location || agent.identity.homeDistrictId !== scene.districtId) continue;
    const decision = decideNpcActivity(agent.identity, agent.needs, state.time, agent.decision);
    if (!decision || !(args.kind === "food" ? decision.activity === "eat" : ["shop", "work"].includes(decision.activity))) continue;
    const destination = resolvePopulationDestination(agent.identity, decision, args.isActive);
    if (!destination || !samePopulationScene(destination, scene)) continue;
    const placed: PopulationAgent = {
      ...agent,
      decision,
      effectiveDecision: decision,
      destination,
      location: {
        endpoint: { destination: scene, accessCell: portal.exterior.accessCell },
        journey: null,
      },
      venuePosition: portal.entry,
    };
    const execution = planPopulationVenueExecution({
      agent: placed,
      scene,
      sceneKind: args.kind,
      fixtures: args.fixtures,
      position: portal.entry,
      reservedFixtureIds: args.reservedFixtureIds,
      occupiedTargets: args.occupied,
      approach: navigation.approach,
    });
    if (!execution) continue;
    return {
      ...state,
      agents: state.agents.map((item) =>
        item === agent ? { ...placed, venueExecution: execution } : item,
      ),
    };
  }
  return state;
}

export function recordPopulationVenueArrival(
  state: PopulationRuntime,
  execution: PopulationVenueExecution,
  position: WalkPoint,
  stationAvailable: boolean,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === execution.assignment.npcId);
  if (
    !agent ||
    !agent.venueExecution ||
    agent.venueExecution.assignment.fixtureId !== execution.assignment.fixtureId ||
    agent.venueExecution.activity !== execution.activity
  )
    return state;
  const confirmed = confirmPopulationVenueArrival(
    agent.venueExecution,
    agent,
    position,
    state.time,
    stationAvailable,
  );
  if (!confirmed || confirmed.startedAt === null || agent.venueExecution.startedAt !== null)
    return state;
  return {
    ...state,
    agents: state.agents.map((item) =>
      item === agent ? { ...agent, venueExecution: confirmed, venuePosition: position } : item,
    ),
  };
}

/** Checkpoint a position only for its current confirmed scene owner. */
export function recordPopulationVenuePosition(
  state: PopulationRuntime,
  npcId: string,
  scene: import("./npc-population-movement").PopulationDestination,
  position: WalkPoint,
  canWalk: (point: WalkPoint) => boolean,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === npcId);
  if (
    !agent?.location ||
    agent.location.journey ||
    !samePopulationScene(agent.location.endpoint.destination, scene) ||
    !position.every(Number.isFinite) ||
    !canWalk(position) ||
    (agent.venuePosition && distance(agent.venuePosition, position) < 0.001)
  )
    return state;
  return {
    ...state,
    agents: state.agents.map((item) =>
      item === agent ? { ...agent, venuePosition: position } : item,
    ),
  };
}
