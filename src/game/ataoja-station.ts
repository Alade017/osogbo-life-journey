import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const ATAOJA_STATION_LANDMARK = "ataoja-police-station";
export const ATAOJA_STATION_DISTRICT = "ataoja-police-station";
export const ATAOJA_STATION_NAME = "Ataoja Police Station";

export function ataojaArrivalSearch(
  slug: string,
  landmark?: string | null,
): { landmark: typeof ATAOJA_STATION_LANDMARK } | undefined {
  return slug === ATAOJA_STATION_DISTRICT && landmark === ATAOJA_STATION_LANDMARK
    ? { landmark: ATAOJA_STATION_LANDMARK }
    : undefined;
}

export type AtaojaArea = "compound" | "intake" | "operations";
export type AtaojaPublicArea = Exclude<AtaojaArea, "operations">;
type Footprint = { x: number; z: number; width: number; depth: number };

export const ataojaStation = {
  width: 27,
  depth: 14,
  compoundWidth: 41,
  compoundDepth: 23,
  entrance: [0, 0] as WalkPoint,
  spawn: [0, 21] as WalkPoint,
  outerApproach: [0, 1] as WalkPoint,
  innerApproach: [0, -1] as WalkPoint,
  gatehouse: { x: -4.1, z: 19.2, width: 3.5, depth: 3.15 },
  flagIsland: { x: 0, z: 11.5, width: 6.3, depth: 4.4 },
  fleet: {
    x: 15.5,
    z: 12,
    width: 7.2,
    depth: 14.8,
    stalls: [6, 10, 14, 18],
  },
  tower: { x: -17.1, z: 7.5, width: 3.4, depth: 3.4 },
  barrier: { x: 5.6, z: 20.9, width: 6.56, depth: 0.42 },
  facadePlanters: [-10.5, 10.5].map((x) => ({ x, z: 1.05, width: 10.5, depth: 1.35 })),
  leftWing: { x: -15.9, z: -1, width: 6.3, depth: 12.7 },
  counters: [-9, -3, 3].map((x) => ({ x, z: -8.6, width: 4.5, depth: 1.45 })),
  records: { x: 10.3, z: -8.7, width: 4.35, depth: 3.45 },
  benches: [-7.4, 7.4].flatMap((x) =>
    [-3.55, -5.6].map((z) => ({ x, z, width: 3.1, depth: 0.85 })),
  ),
  staffLineZ: -10,
};

export const ataojaStops: Record<
  AtaojaPublicArea,
  readonly { id: string; label: string; point: WalkPoint; detail: string }[]
> = {
  compound: [
    {
      id: "gatehouse",
      label: "Gatehouse",
      point: [-4, 16.5],
      detail: "The pedestrian path continues past the vehicle gate.",
    },
    {
      id: "forecourt",
      label: "Flagpole forecourt",
      point: [-4.5, 11.5],
      detail: "Follow the paved approach to the public entrance.",
    },
    {
      id: "patrol",
      label: "Patrol bays",
      point: [10.5, 11.5],
      detail: "Covered fleet bays for patrol cars and response vans.",
    },
  ],
  intake: [
    {
      id: "complaints",
      label: "Complaints counter",
      point: [-9, -7],
      detail: "Ask the charge office about available station services.",
    },
    {
      id: "reports",
      label: "Incident reports",
      point: [-3, -7],
      detail: "The report desk is the public point of contact for in-game incidents.",
    },
    {
      id: "clearances",
      label: "Civic clearances",
      point: [3, -7],
      detail: "Ask staff which civic clearance services are available.",
    },
    {
      id: "waiting",
      label: "Waiting area",
      point: [5, -4.5],
      detail: "Public seating beside the intake aisle.",
    },
    {
      id: "staff",
      label: "Staff entrance",
      point: [0, -9],
      detail: "The staff wing is reserved for station work and case events.",
    },
  ],
};

const {
  flagIsland,
  fleet,
  gatehouse,
  tower,
  leftWing,
  counters,
  benches,
  records,
  barrier,
  facadePlanters,
} = ataojaStation;
const obstacles: Record<AtaojaPublicArea, readonly Footprint[]> = {
  compound: [flagIsland, fleet, gatehouse, tower, leftWing, barrier, ...facadePlanters],
  intake: [...counters, ...benches, records],
};

export function canWalkAtAtaoja(area: AtaojaPublicArea, [x, z]: WalkPoint) {
  const { width, compoundWidth, compoundDepth, staffLineZ } = ataojaStation;
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (
    area === "compound"
      ? Math.abs(x) > compoundWidth / 2 - 0.5 || z < 0.5 || z > compoundDepth - 0.5
      : Math.abs(x) > width / 2 - 0.5 || z > -0.5 || z < staffLineZ + 0.5
  )
    return false;

  return obstacles[area].every(
    (item) =>
      Math.abs(x - item.x) > item.width / 2 + 0.34 || Math.abs(z - item.z) > item.depth / 2 + 0.34,
  );
}

export function ataojaRoute(area: AtaojaPublicArea, from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (point) => canWalkAtAtaoja(area, point));
}

export function ataojaPoint([x, z]: WalkPoint): [number, number, number] {
  return [x, 0.055, z];
}
