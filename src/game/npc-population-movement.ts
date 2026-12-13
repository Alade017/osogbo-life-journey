import town from "@/data/osogbo-town.json";
import { populationFoodFacilities, selectPopulationFoodFacility } from "./npc-population-food";
import type { PopulationIdentity } from "./npc-population";
import { populationSeed } from "./npc-population";
import { UNIOSUN_CAMPUS_POPULATION_PLACE } from "./npc-population-campus";
import type { NpcDecision } from "./npc-population-needs";
import type { GroundRect } from "./neighborhood-geometry";
import {
  neighborhoodNpcPathWithFallback,
  neighborhoodNpcAvoidanceStep,
  type NpcPoint,
} from "./neighborhood-npc-layout";

export type PopulationDestination = Readonly<{
  districtId: string;
  locationSlug: string | null;
  landmarkId: string | null;
  kind: "district" | "venue";
}>;
type Landmark = (typeof town.landmarks)[number];
/** Resolve the dealership from authored town data; never invent its district or landmark ID. */
export function populationPrimeRideDestination(
  isActive: (slug: string) => boolean,
): PopulationDestination | null {
  const dealership = town.landmarks.find(
    (landmark) => landmark.locationSlug === "car-dealership",
  );
  if (!dealership?.locationSlug || !isActive(dealership.locationSlug)) return null;
  return {
    kind: "venue",
    districtId: dealership.districtId,
    locationSlug: dealership.locationSlug,
    landmarkId: dealership.id,
  };
}

type PopulationPlaceCandidate = Pick<Landmark, "id" | "districtId"> & { locationSlug: string };

function eligible(npc: PopulationIdentity, decision: NpcDecision, landmark: Landmark): boolean {
  if (!landmark.locationSlug || !landmark.grid) return false;
  switch (decision.place) {
    case "market":
      return landmark.category === "market";
    case "park":
      return (
        landmark.id === "neighborhood-play-park" ||
        landmark.id === "sports-ground" ||
        landmark.id === "shrine-garden-park"
      );
    case "clinic":
      return landmark.category === "health" && landmark.id !== "community-pharmacy";
    case "workplace":
      if (npc.category === "transport")
        return landmark.id === "transit-park" || landmark.id === "east-transit-terminal";
      if (npc.category === "public-service")
        return (
          landmark.id === "civic-court" ||
          landmark.id === "oke-baale-local-government-hq" ||
          landmark.id === "post-office"
        );
      if (npc.role === "Shop assistant") return landmark.category === "market";
      if (npc.role === "Artisan")
        return landmark.id === "hair-salon-tailor" || landmark.id === "art-craft-gallery";
      return landmark.id === "harvest-tech-hub" || landmark.buildingType === "bank";
    default:
      return false;
  }
}

/** Resolve stable intentions against authored map data and an optional active-location index.
 * Home means district only; no property ownership or actual doorway is invented.
 * Restrooms require venue-specific facilities and are intentionally unresolved.
 */
export function resolvePopulationDestination(
  npc: PopulationIdentity,
  decision: NpcDecision,
  isActive: (slug: string) => boolean,
): PopulationDestination | null {
  if (npc.source !== "generated" || !npc.homeDistrictId) return null;
  // A meal intention may plan a real dining destination, but never grants entry or recovery.
  // District-local Buka facilities retain their zone identity in the food registry.
  if (decision.activity === "eat") {
    const facilities = populationFoodFacilities(isActive);
    const local = facilities.filter((item) => item.destination.districtId === npc.homeDistrictId);
    const facility =
      selectPopulationFoodFacility(npc, local, "dine", () => true) ??
      selectPopulationFoodFacility(
        npc,
        local,
        "ready-to-eat",
        (item) => item.destination.kind === "venue",
      ) ??
      selectPopulationFoodFacility(npc, facilities, "dine", () => true);
    if (facility) return facility.destination;
  }
  if (decision.place === "home" || decision.place === "street") {
    return {
      kind: "district",
      districtId: npc.homeDistrictId,
      locationSlug: null,
      landmarkId: null,
    };
  }
  const campus = UNIOSUN_CAMPUS_POPULATION_PLACE;
  const candidates: readonly PopulationPlaceCandidate[] = [
    ...(town.landmarks.filter(
      (landmark) =>
        eligible(npc, decision, landmark) &&
        !!landmark.locationSlug &&
        isActive(landmark.locationSlug),
    ) as readonly PopulationPlaceCandidate[]),
    ...(decision.place === "campus" && isActive(campus.locationSlug) ? [campus] : []),
  ];
  // Prefer a matching facility in the home district, otherwise use a stable citywide choice.
  const local = candidates.filter((landmark) => landmark.districtId === npc.homeDistrictId);
  const pool = local.length ? local : candidates;
  const selected = pool.length
    ? pool[populationSeed(npc.id + ":" + decision.place) % pool.length]
    : undefined;
  if (!selected?.locationSlug) return null;
  return {
    kind: "venue",
    districtId: selected.districtId,
    locationSlug: selected.locationSlug,
    landmarkId: selected.id,
  };
}

export type LocalNpcMovement = Readonly<{
  status: "walking" | "arrived" | "blocked";
  position: NpcPoint;
  destination: NpcPoint;
  waypoints: readonly NpcPoint[];
  waypointIndex: number;
}>;
export type LocalNpcNavigation = Readonly<{
  bounds: GroundRect;
  occupied: readonly GroundRect[];
  gridSize: number;
  arrivalTolerance: number;
  minimumSeparation: number;
}>;
const distance = (a: NpcPoint, b: NpcPoint) => Math.hypot(a.x - b.x, a.y - b.y);
const finitePoint = (p: NpcPoint) => Number.isFinite(p.x) && Number.isFinite(p.y);

export function planPopulationLocalMovement(
  start: NpcPoint,
  destination: NpcPoint,
  navigation: LocalNpcNavigation,
  reservedPaths: readonly (readonly NpcPoint[])[] = [],
): LocalNpcMovement {
  const valid =
    finitePoint(start) &&
    finitePoint(destination) &&
    Number.isFinite(navigation.gridSize) &&
    navigation.gridSize > 0;
  const route = valid
    ? neighborhoodNpcPathWithFallback(
        start,
        destination,
        navigation.occupied,
        navigation.bounds,
        reservedPaths,
        navigation.gridSize,
      )
    : null;
  return {
    status: !route
      ? "blocked"
      : distance(start, destination) <= navigation.arrivalTolerance
        ? "arrived"
        : "walking",
    position: start,
    destination,
    waypoints: route ?? [],
    waypointIndex: 0,
  };
}

/** Advance along validated waypoints without teleporting on a failed or blocked route.
 * Caller owns timing, actor reservations and retry policy.
 */
export function stepPopulationLocalMovement(
  state: LocalNpcMovement,
  navigation: LocalNpcNavigation,
  blockers: readonly NpcPoint[],
  maxStep: number,
): LocalNpcMovement {
  if (state.status !== "walking" || !Number.isFinite(maxStep) || maxStep <= 0) return state;
  const waypoint = state.waypoints[state.waypointIndex];
  if (!waypoint) return { ...state, status: "blocked" };
  const position = neighborhoodNpcAvoidanceStep(
    state.position,
    waypoint,
    blockers,
    maxStep,
    navigation.minimumSeparation,
    navigation.occupied,
    navigation.bounds,
  );
  const reached = distance(position, waypoint) <= navigation.arrivalTolerance;
  const waypointIndex = state.waypointIndex + (reached ? 1 : 0);
  const finished = waypointIndex >= state.waypoints.length;
  return {
    ...state,
    position,
    waypointIndex,
    status: finished
      ? distance(position, state.destination) <= navigation.arrivalTolerance
        ? "arrived"
        : "blocked"
      : "walking",
  };
}
