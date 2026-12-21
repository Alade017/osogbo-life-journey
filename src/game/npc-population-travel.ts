import { findTownRoute, sampleTownRoute, type RouteCell } from "./town-route";
import type { GameTime } from "@/lib/game-time";
import type { PopulationDestination } from "./npc-population-movement";

export type PopulationTravelMode = "walking" | "korope" | "keke" | "okada" | "car";
export type PopulationTravelPhase =
  "waiting" | "boarding" | "traveling" | "disembarking" | "arrived";
export type JourneyEndpoint = Readonly<{
  destination: PopulationDestination;
  accessCell: RouteCell;
}>;
export type PopulationJourney = Readonly<{
  npcId: string;
  origin: JourneyEndpoint;
  destination: JourneyEndpoint;
  mode: PopulationTravelMode;
  route: readonly RouteCell[];
  startMinute: number;
  waitMinutes: number;
  boardingMinutes: number;
  travelMinutes: number;
  disembarkingMinutes: number;
}>;
const MODE_TIMING: Record<PopulationTravelMode, readonly [number, number, number, number]> = {
  walking: [0, 0, 2.4, 0],
  korope: [5, 1, 1.25, 1],
  keke: [2, 1, 0.95, 1],
  okada: [1, 1, 0.8, 1],
  car: [0, 1, 0.7, 1],
};
const minute = (time: GameTime) => (time.day - 1) * 1440 + time.hour * 60 + time.minute;
const sameCell = (a: RouteCell, b: RouteCell) => a[0] === b[0] && a[1] === b[1];
const validRoute = (
  route: readonly RouteCell[],
  rows: readonly string[],
  mode: PopulationTravelMode,
) => {
  if (!route.length) return false;
  return route.every((cell, index) => {
    const [x, z] = cell;
    if (!Number.isInteger(x) || !Number.isInteger(z) || z < 0 || z >= rows.length) return false;
    const tile = rows[z]?.[x];
    if (tile === undefined || tile === "w" || tile === "p") return false;
    if (mode !== "walking" && tile !== "r") return false;
    if (index === 0) return true;
    const previous = route[index - 1]!;
    return Math.abs(x - previous[0]) + Math.abs(z - previous[1]) === 1;
  });
};

/** Caller supplies confirmed access points and mode eligibility, including vehicle access.
 * Walking requires an independently validated pedestrian path, never the road-only vehicle path.
 * All timings are provisional simulation estimates, not fares or player RPC quotes.
 */
export function planPopulationJourney(args: {
  npcId: string;
  origin: JourneyEndpoint;
  destination: JourneyEndpoint;
  mode: PopulationTravelMode;
  availableModes: readonly PopulationTravelMode[];
  rows: readonly string[];
  time: GameTime;
  pedestrianRoute?: readonly RouteCell[];
}): PopulationJourney | null {
  const { npcId, origin, destination, mode, rows, time } = args;
  if (!npcId || !args.availableModes.includes(mode)) return null;
  if (![...origin.accessCell, ...destination.accessCell].every(Number.isFinite)) return null;
  const route =
    mode === "walking"
      ? args.pedestrianRoute
      : findTownRoute(rows, origin.accessCell, destination.accessCell)?.cells;
  if (!route || !validRoute(route, rows, mode)) return null;
  // No silent snapping or unvalidated access legs.
  if (
    !sameCell(route[0]!, origin.accessCell) ||
    !sameCell(route[route.length - 1]!, destination.accessCell)
  )
    return null;
  const distance = route
    .slice(1)
    .reduce(
      (sum, cell, index) =>
        sum + Math.hypot(cell[0] - route[index]![0], cell[1] - route[index]![1]),
      0,
    );
  const [waitMinutes, boardingMinutes, minutesPerCell, disembarkingMinutes] = MODE_TIMING[mode];
  return {
    npcId,
    origin,
    destination,
    mode,
    route: route.map((cell) => [cell[0], cell[1]] as const),
    startMinute: minute(time),
    waitMinutes,
    boardingMinutes,
    travelMinutes: Math.max(1, Math.ceil(distance * minutesPerCell)),
    disembarkingMinutes,
  };
}

export type PopulationJourneyView = Readonly<{
  phase: PopulationTravelPhase;
  progress: number;
  position: RouteCell;
  /** Null while traveling: neither scene owns the actor. */
  scene: PopulationDestination | null;
}>;

/** Derive phase from the shared game clock, including midnight and skipped ticks. */
export function populationJourneyAt(
  journey: PopulationJourney,
  time: GameTime,
): PopulationJourneyView {
  const elapsed = Math.max(0, minute(time) - journey.startMinute);
  const depart = journey.waitMinutes + journey.boardingMinutes;
  const reach = depart + journey.travelMinutes;
  if (elapsed < journey.waitMinutes)
    return {
      phase: "waiting",
      progress: 0,
      position: journey.origin.accessCell,
      scene: journey.origin.destination,
    };
  if (elapsed < depart)
    return {
      phase: "boarding",
      progress: 0,
      position: journey.origin.accessCell,
      scene: journey.origin.destination,
    };
  if (elapsed < reach) {
    const progress = (elapsed - depart) / journey.travelMinutes;
    // Distance-based sampling supports pedestrian paths with unequal segment lengths.
    const lengths = journey.route
      .slice(1)
      .map((cell, index) =>
        Math.hypot(cell[0] - journey.route[index]![0], cell[1] - journey.route[index]![1]),
      );
    let remaining = lengths.reduce((sum, length) => sum + length, 0) * progress;
    let position = journey.route[0]!;
    for (let i = 0; i < lengths.length; i++) {
      const length = lengths[i]!;
      if (remaining <= length && length > 0) {
        position = sampleTownRoute(journey.route.slice(i, i + 2), remaining / length) ?? position;
        break;
      }
      remaining -= length;
      position = journey.route[i + 1]!;
    }
    return { phase: "traveling", progress, position, scene: null };
  }
  return {
    phase: elapsed < reach + journey.disembarkingMinutes ? "disembarking" : "arrived",
    progress: 1,
    position: journey.destination.accessCell,
    scene: journey.destination.destination,
  };
}
