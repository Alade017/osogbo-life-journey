import type { GameTime } from "@/lib/game-time";
import {
  populationWeatherTravelMinutes,
  type PopulationEnvironment,
} from "./npc-population-environment";
import type { PopulationDestination } from "./npc-population-movement";
import {
  planPopulationJourney,
  populationJourneyAt,
  type JourneyEndpoint,
  type PopulationJourney,
  type PopulationTravelMode,
} from "./npc-population-travel";
import type { PopulationScenePortal } from "./npc-population-portal";
import type { RouteCell } from "./town-route";

export type PopulationLocation = Readonly<{
  endpoint: JourneyEndpoint;
  journey: PopulationJourney | null;
  /** Portal reserved for the current venue-bound journey; null for direct district travel. */
  pendingPortal?: PopulationScenePortal | null;
}>;
export type PopulationAccess = Readonly<{
  rows: readonly string[];
  /** Direct world endpoint for district destinations. */
  endpointFor: (destination: PopulationDestination) => JourneyEndpoint | null;
  /** Venue destinations travel to a verified exterior endpoint, then cross this portal. */
  portalFor?: (destination: PopulationDestination) => PopulationScenePortal | null;
  modesFor: (
    origin: JourneyEndpoint,
    destination: JourneyEndpoint,
  ) => readonly PopulationTravelMode[];
  pedestrianRoute?: (
    origin: JourneyEndpoint,
    destination: JourneyEndpoint,
  ) => readonly RouteCell[] | null;
}>;
const sameDestination = (a: PopulationDestination, b: PopulationDestination) =>
  a.kind === b.kind &&
  a.districtId === b.districtId &&
  a.locationSlug === b.locationSlug &&
  a.landmarkId === b.landmarkId;
const allowed = (destination: PopulationDestination, environment: PopulationEnvironment) =>
  !environment.unsafeDistrictIds.has(destination.districtId) &&
  (!destination.locationSlug || !environment.closedLocationSlugs.has(destination.locationSlug));

/** One journey per identity. Venue travel terminates at a verified exterior endpoint;
 * scene ownership changes only through the matching portal command. An arrived journey
 * remains pending until that command consumes it, preventing a new route from replacing it.
 */
export function advancePopulationLocation(
  npcId: string,
  state: PopulationLocation,
  desired: PopulationDestination | null,
  time: GameTime,
  environment: PopulationEnvironment,
  access: PopulationAccess,
): PopulationLocation {
  if (state.journey) {
    const view = populationJourneyAt(state.journey, time);
    if (view.phase === "arrived") {
      if (state.pendingPortal) {
        const interior = state.pendingPortal.interior;
        if (!desired || !sameDestination(desired, interior) || !allowed(interior, environment))
          return { endpoint: state.journey.destination, journey: null, pendingPortal: null };
        return state;
      }
      return { endpoint: state.journey.destination, journey: null, pendingPortal: null };
    }
    if (view.phase === "disembarking") return state;
    if (view.phase === "waiting" || view.phase === "boarding") {
      const target = state.journey.destination.destination;
      if (
        !desired ||
        !allowed(state.endpoint.destination, environment) ||
        !allowed(desired, environment) ||
        !(sameDestination(desired, target) ||
          (target.kind === "district" && access.portalFor?.(desired) &&
            sameDestination(access.portalFor(desired)!.exterior.destination, target)))
      )
        return { ...state, journey: null, pendingPortal: null };
    }
    return state;
  }
  // A venue-owned actor must leave through its scene portal before world routing.
  // Its interior coordinates are not interchangeable with the exterior road cell.
  if (state.endpoint.destination.kind === "venue") return state;
  if (
    !desired ||
    sameDestination(state.endpoint.destination, desired) ||
    !allowed(state.endpoint.destination, environment) ||
    !allowed(desired, environment)
  )
    return state;

  const portal = desired.kind === "venue" ? access.portalFor?.(desired) ?? null : null;
  if (desired.kind === "venue" && (!portal || !sameDestination(portal.interior, desired))) return state;
  const endpoint = portal ? portal.exterior : access.endpointFor(desired);
  if (!endpoint || (!portal && !sameDestination(endpoint.destination, desired))) return state;

  const modes = access.modesFor(state.endpoint, endpoint);
  for (const mode of modes) {
    const pedestrianRoute =
      mode === "walking" ? access.pedestrianRoute?.(state.endpoint, endpoint) : null;
    const journey = planPopulationJourney({
      npcId,
      origin: state.endpoint,
      destination: endpoint,
      mode,
      availableModes: modes,
      rows: access.rows,
      time,
      ...(pedestrianRoute ? { pedestrianRoute } : {}),
    });
    if (journey)
      return {
        ...state,
        pendingPortal: portal,
        journey: {
          ...journey,
          travelMinutes: populationWeatherTravelMinutes(
            journey.travelMinutes,
            mode,
            time,
            environment.weather,
          ),
        },
      };
  }
  return state;
}

export function populationLocationOwner(
  state: PopulationLocation,
  time: GameTime,
): PopulationDestination | null {
  return state.journey
    ? populationJourneyAt(state.journey, time).scene
    : state.endpoint.destination;
}
