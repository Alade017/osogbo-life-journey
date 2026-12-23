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
  /** Verified road-to-neighborhood route; it does not prove the venue's interior doorway. */
  exteriorApproach?: Readonly<{
    approachPoint: Readonly<{ x: number; y: number }>;
    approachCell: readonly [number, number];
    exteriorRoadCell: readonly [number, number];
    pedestrianRoute: readonly (readonly [number, number])[];
    /** Authored hand-built neighborhood path that terminates at the venue's exterior gate. */
    localConnector?: Readonly<{
      sceneSlug: string;
      pathId: string;
      from: Readonly<{ x: number; y: number }>;
      to: Readonly<{ x: number; y: number }>;
    }> | undefined;
  }> | undefined;
  interior: PopulationDestination;
  /** Authored, walkable threshold inside the destination scene (not a fixture target). */
  entry: WalkPoint;
  /** Authored return threshold in the same destination scene. */
  exit: WalkPoint;
}>;
const sameCell = (a: readonly [number, number], b: readonly [number, number]) =>
  a[0] === b[0] && a[1] === b[1];

/** Verify the complete town-road to neighborhood-side approach contract. */
export function hasVerifiedPopulationExteriorApproach(portal: PopulationScenePortal): boolean {
  const approach = portal.exteriorApproach;
  const route = approach?.pedestrianRoute;
  return !!approach &&
    portal.exterior.destination.kind === "district" &&
    !!route?.length &&
    Number.isFinite(approach.approachPoint.x) &&
    Number.isFinite(approach.approachPoint.y) &&
    sameCell(approach.approachCell, portal.exterior.accessCell) &&
    sameCell(route[0]!, approach.exteriorRoadCell) &&
    sameCell(route[route.length - 1]!, approach.approachCell) &&
    route.every((cell, index) =>
      Number.isInteger(cell[0]) &&
      Number.isInteger(cell[1]) &&
      (index === 0 ||
        Math.abs(cell[0] - route[index - 1]![0]) +
          Math.abs(cell[1] - route[index - 1]![1]) === 1),
    ) &&
    (!approach.localConnector ||
      (approach.localConnector.sceneSlug === portal.interior.locationSlug &&
        approach.localConnector.pathId.length > 0 &&
        [approach.localConnector.from.x, approach.localConnector.from.y,
          approach.localConnector.to.x, approach.localConnector.to.y].every(Number.isFinite) &&
        Math.hypot(
          approach.approachPoint.x - approach.localConnector.to.x,
          approach.approachPoint.y - approach.localConnector.to.y,
        ) <= 0.001));
}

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
    !hasVerifiedPopulationExteriorApproach(portal) ||
    !args.entryReady ||
    !args.canWalk(portal.entry) ||
    !args.canWalk(portal.exit) ||
    environment.unsafeDistrictIds.has(portal.interior.districtId) ||
    (portal.interior.locationSlug &&
      environment.closedLocationSlugs.has(portal.interior.locationSlug))
  )
    return null;
  if (location.journey && populationJourneyAt(location.journey, args.time).phase !== "arrived")
    return null;
  const endpoint = location.journey?.destination ?? location.endpoint;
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
  };
}

export function confirmPopulationPortalExit(
  location: PopulationLocation,
  portal: PopulationScenePortal,
  position: WalkPoint,
): PopulationLocation | null {
  if (
    !hasVerifiedPopulationExteriorApproach(portal) ||
    location.journey ||
    !samePopulationScene(location.endpoint.destination, portal.interior) ||
    !position.every(Number.isFinite) ||
    Math.hypot(position[0] - portal.exit[0], position[1] - portal.exit[1]) > 0.15
  )
    return null;
  return { endpoint: portal.exterior, journey: null };
}
