import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const BEAUTY_SPA_ID = "olaiya-barber";
export const BEAUTY_SPA_NAME = "Beauty Salon & Spa";
export const BEAUTY_SPA_DISTRICT = "city-centre";
export const BEAUTY_SPA_ZONE = "zone-shop-barber";

export function beautySpaDestination() {
  return {
    to: "/location/$slug" as const,
    params: { slug: BEAUTY_SPA_DISTRICT },
    search: { landmark: BEAUTY_SPA_ID },
  };
}

export type SpaArea = "forecourt" | "salon";
export type SpaPoint = [number, number, number];
export type SpaFixture = { x: number; z: number; w: number; d: number };
type Door = { x: number; z: number; width: number; axis: "x" | "z" };

export const spaFloor = 0.42;
export const spaSpawn: WalkPoint = [-4.5, 11.5];
export const spaExteriorDoors = {
  front: { forecourt: [-4.5, 1], salon: [-4.5, -1] },
  garden: { forecourt: [12, -8], salon: [10, -8] },
} satisfies Record<string, Record<SpaArea, WalkPoint>>;
export type SpaExteriorDoor = keyof typeof spaExteriorDoors;

export const spaGate = { x: -4.5, z: 9.5, width: 2.45, axis: "x" } satisfies Door;
export const spaPublicOpening = { x: 0.5, z: -5.5, width: 3, axis: "x" } satisfies Door;
export const spaInteriorDoors = {
  corridor: { x: 6.5, z: -11.5, width: 2.05, axis: "x" },
  massage: { x: -8, z: -14.5, width: 1.95, axis: "x" },
  facial: { x: -2.5, z: -14.5, width: 1.95, axis: "x" },
  sauna: { x: 3, z: -14.5, width: 1.95, axis: "x" },
  restroom: { x: 8.25, z: -14.5, width: 1.95, axis: "x" },
} satisfies Record<string, Door>;
export type SpaInteriorDoor = keyof typeof spaInteriorDoors;

const intervals = [-11, -5.5, 0, 5.5, 11];
export const spaRoomWalls = intervals.slice(1, -1).map((x) => ({ x, z: -16.25, w: 0.16, d: 3.5 }));

export function wallAlongX(left: number, right: number, door: Door): SpaFixture[] {
  const edge = door.width / 2;
  const sections = [
    [left, door.x - edge],
    [door.x + edge, right],
  ] as const;
  return sections.map(([a, b]) => ({
    x: (a + b) / 2,
    z: door.z,
    w: b - a,
    d: 0.18,
  }));
}

export const spaPartitions = [
  ...wallAlongX(-11, 11, spaPublicOpening),
  ...wallAlongX(-11, 11, spaInteriorDoors.corridor),
  ...["massage", "facial", "sauna", "restroom"].flatMap((id, i) =>
    wallAlongX(intervals[i]!, intervals[i + 1]!, spaInteriorDoors[id as SpaInteriorDoor]),
  ),
  ...spaRoomWalls,
];

export const spaFixtures = {
  reception: { x: -5.45, z: -3.7, w: 3.85, d: 1.45 },
  lounge: { x: -9.4, z: -3.65, w: 1.15, d: 3.05 },
  receptionShelf: { x: -5.5, z: -5.04, w: 4, d: 0.64 },
  styling: [-9.25, -6.85, -4.45, -2.05].map((x) => ({ x, z: -9.9, w: 1.55, d: 2.15 })),
  shampoo: [0.45, 2.35].map((x) => ({ x, z: -9.3, w: 1.3, d: 1.8 })),
  nails: { x: 5.4, z: -7.4, w: 2.8, d: 1.8 },
  pedicure: [-6.65, -9.65].map((z) => ({ x: 9.4, z, w: 1.55, d: 1.72 })),
  beds: [-8.7, -3.15].map((x) => ({ x, z: -16.27, w: 1.22, d: 2.0 })),
  saunaBench: { x: 3, z: -17.3, w: 4.5, d: 0.95 },
  saunaSide: { x: 4.83, z: -16.3, w: 0.84, d: 1.14 },
  sink: { x: 9.65, z: -16.25, w: 0.69, d: 1.06 },
  toilet: { x: 7, z: -17.13, w: 0.84, d: 0.88 },
  shower: { x: 9.96, z: -17.37, w: 1.16, d: 1.13 },
  frontPlanters: [
    { x: -8.75, z: 0.8, w: 3.75, d: 1.0 },
    { x: 4.75, z: 0.77, w: 10.3, d: 1 },
  ],
  gatePlanters: [
    { x: -8.1, z: 6.5, w: 3.2, d: 1.7 },
    { x: -0.85, z: 6.5, w: 3.2, d: 1.7 },
  ],
  gardenPlants: [
    { x: 13.4, z: -14.7, w: 1.45, d: 4.4 },
    { x: 13.4, z: -4.2, w: 1.15, d: 2.4 },
  ],
  gardenSeats: [
    { x: 12.66, z: -2.45, w: 0.94, d: 1.0 },
    { x: 13.42, z: -1.1, w: 0.96, d: 0.92 },
  ],
} satisfies Record<string, SpaFixture | SpaFixture[]>;

export const spaStops = {
  forecourt: [
    { id: "street", label: "Street entrance", point: spaSpawn },
    { id: "garden", label: "Side garden", point: [12, -6.5] as WalkPoint },
  ],
  salon: [
    { id: "reception", label: "Reception", point: [-5.5, -2.5] as WalkPoint },
    { id: "styling", label: "Hair styling", point: [-6.75, -8.25] as WalkPoint },
    { id: "shampoo", label: "Shampoo bay", point: [1.5, -7.75] as WalkPoint },
    { id: "nails", label: "Manicure & pedicure", point: [7.5, -6.25] as WalkPoint },
    { id: "corridor", label: "Spa corridor", point: [6.5, -13] as WalkPoint },
    { id: "massage", label: "Massage room", point: [-7.5, -16.0] as WalkPoint },
    { id: "facial", label: "Facial room", point: [-1.75, -16.0] as WalkPoint },
    { id: "sauna", label: "Cedar sauna", point: [3, -16.0] as WalkPoint },
    { id: "restroom", label: "Restroom", point: [8.25, -16.25] as WalkPoint },
  ],
};

const sceneObstacles: Record<SpaArea, readonly SpaFixture[]> = {
  forecourt: [
    ...wallAlongX(-14, 14.5, spaGate),
    ...spaFixtures.frontPlanters,
    ...spaFixtures.gatePlanters,
    ...spaFixtures.gardenPlants,
    ...spaFixtures.gardenSeats,
  ],
  salon: [
    ...spaPartitions,
    spaFixtures.reception,
    spaFixtures.lounge,
    spaFixtures.receptionShelf,
    ...spaFixtures.styling,
    ...spaFixtures.shampoo,
    spaFixtures.nails,
    ...spaFixtures.pedicure,
    ...spaFixtures.beds,
    spaFixtures.saunaBench,
    spaFixtures.saunaSide,
    spaFixtures.sink,
    spaFixtures.toilet,
    spaFixtures.shower,
  ],
};

export function canWalkAtSpa(area: SpaArea, [x, z]: WalkPoint) {
  if (area === "salon") {
    if (Math.abs(x) > 10.5 || z < -17.5 || z > -0.5) return false;
  } else {
    if (x < -13.5 || x > 14 || z < -18.5 || z > 12.5) return false;
    if (z <= 0 && Math.abs(x) < 11.5) return false;
  }
  return !sceneObstacles[area].some(
    (f) => Math.abs(x - f.x) < f.w / 2 + 0.3 && Math.abs(z - f.z) < f.d / 2 + 0.3,
  );
}

export function spaRoute(area: SpaArea, from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (point) => canWalkAtSpa(area, point));
}

export function crossesSpaDoor(path: readonly WalkPoint[], door: Door) {
  const pivot = door.axis === "x" ? 1 : 0;
  const limit = pivot === 1 ? door.z : door.x;
  const centre = pivot === 1 ? door.x : door.z;
  return path.some((point, index) => {
    const before = path[index - 1];
    if (!before || Math.abs(point[1 - pivot]! - centre) > door.width / 2) return false;
    const a = before[pivot];
    const b = point[pivot];
    return a !== b && Math.min(a, b) <= limit && Math.max(a, b) >= limit;
  });
}

export function spaPoint(area: SpaArea, [x, z]: WalkPoint): SpaPoint {
  if (area === "salon") return [x, spaFloor, z];
  const steps =
    Math.abs(x + 4.5) <= 2.05 ? Math.max(0, Math.min(3, Math.ceil((2.1 - z) / 0.7))) * 0.14 : 0;
  const ramp = Math.abs(z + 8) <= 1.18 && x >= 11 ? Math.max(0, (12.25 - x) / 1.25) * spaFloor : 0;
  return [x, Math.max(steps, ramp), z];
}
