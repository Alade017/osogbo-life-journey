import type { PopulationRuntime, PopulationAgent } from "./npc-population-runtime";
import type { PopulationScenePortal } from "./npc-population-portal";
import {
  samePopulationScene,
  sameVenueExecution,
  planPopulationVenueExecution,
  confirmPopulationVenueArrival,
  type PopulationVenueExecution,
} from "./npc-population-scene";
import type { WalkPoint } from "./grid-walk-path";
import type { VenueFixture } from "@/lib/location-venue-designs";
import type { VenueSceneKind } from "@/lib/venue-scene-resolver";

type Navigation = {
  canWalk: (point: WalkPoint) => boolean;
  approach: (from: WalkPoint, fixture: VenueFixture) => readonly WalkPoint[] | null;
};
const distance = (a: WalkPoint, b: WalkPoint) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Initial population placement, NOT a journey or a portal transfer. Only previously
 * unlocated local identities with the correct scheduled destination are eligible.
 * Repeated calls may fill additional authored fixture slots; existing owners are preserved.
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
    entryOccupied?: readonly WalkPoint[];
    reservedFixtureIds: ReadonlySet<string>;
  },
): PopulationRuntime {
  const { portal, navigation } = args;
  const scene = portal.interior;
  const approach = portal.exteriorApproach;
  const route = approach?.pedestrianRoute;
  const routeVerified =
    !!approach &&
    !!route?.length &&
    portal.exterior.destination.kind === "district" &&
    approach.approachCell[0] === portal.exterior.accessCell[0] &&
    approach.approachCell[1] === portal.exterior.accessCell[1] &&
    route[0]![0] === approach.exteriorRoadCell[0] &&
    route[0]![1] === approach.exteriorRoadCell[1] &&
    route[route.length - 1]![0] === approach.approachCell[0] &&
    route[route.length - 1]![1] === approach.approachCell[1] &&
    route.every((cell, index) =>
      Number.isInteger(cell[0]) &&
      Number.isInteger(cell[1]) &&
      (index === 0 ||
        Math.abs(cell[0] - route[index - 1]![0]) +
          Math.abs(cell[1] - route[index - 1]![1]) === 1),
    );
  if (
    !scene.locationSlug ||
    !scene.landmarkId ||
    !args.isActive(scene.locationSlug) ||
    !routeVerified ||
    !navigation.canWalk(portal.entry) ||
    !navigation.canWalk(portal.exit) ||
    args.entryOccupied?.some((point) => distance(point, portal.entry) < 0.8)
  )
    return state;

  for (const agent of state.agents) {
    const decision = agent.effectiveDecision;
    const location = agent.location;
    const arrived = agent.venueApproach;
    if (
      !location ||
      location.journey ||
      !samePopulationScene(location.endpoint.destination, portal.exterior.destination) ||
      location.endpoint.accessCell[0] !== portal.exterior.accessCell[0] ||
      location.endpoint.accessCell[1] !== portal.exterior.accessCell[1] ||
      agent.identity.homeDistrictId !== scene.districtId ||
      !agent.destination ||
      !samePopulationScene(agent.destination, scene) ||
      !decision ||
      !(args.kind === "food"
        ? decision.activity === "eat"
        : ["shop", "work"].includes(decision.activity)) ||
      !arrived ||
      arrived.status !== "arrived" ||
      arrived.sceneSlug !== scene.locationSlug ||
      arrived.landmarkId !== scene.landmarkId ||
      arrived.decisionMinute !== decision.startedAt
    )
      continue;

    const placed: PopulationAgent = {
      ...agent,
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
    !sameVenueExecution(agent.venueExecution, execution)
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
