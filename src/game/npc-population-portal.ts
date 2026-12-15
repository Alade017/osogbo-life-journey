import type { PopulationLocation } from "./npc-population-location";
import type { PopulationDestination } from "./npc-population-movement";
import type { JourneyEndpoint } from "./npc-population-travel";
import type { WalkPoint } from "./grid-walk-path";
import type { GameTime } from "@/lib/game-time";
import { samePopulationScene } from "./npc-population-scene";
import { populationJourneyAt } from "./npc-population-travel";
import type { PopulationEnvironment } from "./npc-population-environment";

export type PopulationScenePortal = Readonly<{
  exterior: JourneyEndpoint;
  interior: PopulationDestination;
  entry: WalkPoint;
  exit: WalkPoint;
}>;
/** Explicit scene boundary, not a continuous physical path. The exterior must be
 * a confirmed endpoint and the scene adapter must validate entry and exit.
 */
export function confirmPopulationPortalEntry(args: {
  location: PopulationLocation;
  portal: PopulationScenePortal;
  time: GameTime;
  environment: PopulationEnvironment;
  canWalk: (point: WalkPoint) => boolean;
  entryReady: boolean;
}): PopulationLocation | null {
  const { location, portal, environment } = args;
  if (
    !args.entryReady ||
    !args.canWalk(portal.entry) ||
    !args.canWalk(portal.exit) ||
    environment.unsafeDistrictIds.has(portal.interior.districtId) ||
    (portal.interior.locationSlug &&
      environment.closedLocationSlugs.has(portal.interior.locationSlug))
  )
    return null;
  // Entry is only valid after a real world journey reaches the reserved exterior.
  // A matching endpoint without a journey is not proof that an actor physically arrived.
  if (!location.journey || populationJourneyAt(location.journey, args.time).phase !== "arrived")
    return null;
  if (
    !location.pendingPortal ||
    (!samePopulationScene(location.pendingPortal.interior, portal.interior) ||
      !samePopulationScene(location.pendingPortal.exterior.destination, portal.exterior.destination) ||
      location.pendingPortal.exterior.accessCell[0] !== portal.exterior.accessCell[0] ||
      location.pendingPortal.exterior.accessCell[1] !== portal.exterior.accessCell[1])
  )
    return null;
  const endpoint = location.journey.destination;
  if (
    !samePopulationScene(endpoint.destination, portal.exterior.destination) ||
    endpoint.accessCell[0] !== portal.exterior.accessCell[0] ||
    endpoint.accessCell[1] !== portal.exterior.accessCell[1] ||
    endpoint.destination.kind !== "district" ||
    portal.interior.kind !== "venue"
  )
    return null;
  return {
    endpoint: { destination: portal.interior, accessCell: endpoint.accessCell },
    journey: null,
    pendingPortal: null,
  };
}

export function confirmPopulationPortalExit(
  location: PopulationLocation,
  portal: PopulationScenePortal,
  position: WalkPoint,
): PopulationLocation | null {
  if (
    location.journey ||
    !samePopulationScene(location.endpoint.destination, portal.interior) ||
    !position.every(Number.isFinite) ||
    Math.hypot(position[0] - portal.exit[0], position[1] - portal.exit[1]) > 0.15
  )
    return null;
  return { endpoint: portal.exterior, journey: null, pendingPortal: null };
}
