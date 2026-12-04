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
import type { RouteCell } from "./town-route";

export type PopulationLocation = Readonly<{
  endpoint: JourneyEndpoint;
  journey: PopulationJourney | null;
}>;
export type PopulationAccess = Readonly<{
  rows: readonly string[];
  endpointFor: (destination: PopulationDestination) => JourneyEndpoint | null;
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

/** One journey per identity. Never infer a physical entrance from a district centroid.
 * An already departed journey retains ownership until arrival, even if the desired task changes.
 * A closure discovered in transit prevents activity execution, not physical arrival.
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
    if (view.phase === "arrived") return { endpoint: state.journey.destination, journey: null };
    if (view.phase === "waiting" || view.phase === "boarding") {
      if (
        !desired ||
        !sameDestination(desired, state.journey.destination.destination) ||
        !allowed(state.endpoint.destination, environment) ||
        !allowed(desired, environment)
      )
        return { ...state, journey: null };
    }
    return state;
  }
  if (
    !desired ||
    sameDestination(state.endpoint.destination, desired) ||
    !allowed(state.endpoint.destination, environment) ||
    !allowed(desired, environment)
  )
    return state;
  const endpoint = access.endpointFor(desired);
  if (!endpoint || !sameDestination(endpoint.destination, desired)) return state;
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
