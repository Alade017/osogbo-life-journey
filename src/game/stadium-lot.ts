import type { RoomPoint } from "./house-navigation";
import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const STADIUM = {
  width: 154,
  depth: 126,
  gateZ: 54,
  gateWidth: 10,
  spawn: [0, 58] as WalkPoint,
  pitchWidth: 82,
  pitchDepth: 44,
  trackHalfStraight: 31,
  trackInnerRadius: 25.5,
  trackLaneWidth: 1.15,
  trackLanes: 6,
  standWidth: 65,
  standFront: -35,
  standRows: 8,
  tread: 1.75,
  rise: 0.58,
  standAisles: [-23, 0, 23],
  aisleWidth: 3.5,
  practiceCourt: [41, 44] as WalkPoint,
};

export const standTop = STADIUM.standFront - STADIUM.standRows * STADIUM.tread;

export const stadiumRooms = [
  { x: -10, name: "Home changing room", accent: "#366b54" },
  { x: 10, name: "Away changing room", accent: "#315575" },
] as const;

export const stadiumStops = [
  { id: "gate", label: "Main gate", point: STADIUM.spawn },
  { id: "tunnel", label: "Players’ tunnel", point: [0, 42] },
  { id: "pitch", label: "Football pitch", point: [0, 1] },
  { id: "stands", label: "Grandstand", point: [3, standTop - 1.5] },
  { id: "home", label: "Home changing room", point: [-9, 43] },
  { id: "away", label: "Away changing room", point: [9, 43] },
  { id: "court", label: "Practice court", point: STADIUM.practiceCourt },
] as const satisfies ReadonlyArray<{ id: string; label: string; point: WalkPoint }>;

export type StadiumStop = (typeof stadiumStops)[number]["id"];
export type StadiumBarrier = { x: number; z: number; width: number; depth: number };

export const stadiumRoomWalls = stadiumRooms.flatMap(({ x }): StadiumBarrier[] => {
  const innerX = x - Math.sign(x) * 6;
  const outerX = x + Math.sign(x) * 6;
  return [
    { x, z: 35, width: 12.4, depth: 0.4 },
    { x, z: 49, width: 12.4, depth: 0.4 },
    { x: outerX, z: 42, width: 0.4, depth: 14.4 },
    { x: innerX, z: 37.6, width: 0.4, depth: 5.6 },
    { x: innerX, z: 46.4, width: 0.4, depth: 5.6 },
  ];
});

export const stadiumLockers = stadiumRooms.map(({ x }): StadiumBarrier => ({
  x,
  z: 35.93,
  width: 9,
  depth: 1.4,
}));

export const stadiumBenches = stadiumRooms.flatMap(({ x }): StadiumBarrier[] => [
  { x, z: 38.5, width: 5.6, depth: 0.86 },
  { x, z: 46, width: 5.6, depth: 0.86 },
]);

export const stadiumTowers: WalkPoint[] = [
  [-59, -37],
  [59, -37],
  [-59, 33],
  [59, 33],
];

export const stadiumParking: WalkPoint[] = [
  [-47, 45],
  [-39, 45],
  [-31, 45],
];

const obstacles: StadiumBarrier[] = [
  ...stadiumRoomWalls,
  ...stadiumLockers,
  ...stadiumBenches,
  ...stadiumTowers.map(([x, z]) => ({ x, z, width: 3.6, depth: 3.6 })),
  ...[-1, 1].map((side) => ({
    x: STADIUM.practiceCourt[0] + side * 9.25,
    z: STADIUM.practiceCourt[1],
    width: 0.25,
    depth: 0.25,
  })),
  ...stadiumParking.map(([x, z]) => ({ x, z, width: 3, depth: 5.8 })),
  ...[-1, 1].map((side) => ({ x: side * 42.5, z: 0, width: 3.2, depth: 8.2 })),
];

export function isStadiumWalkable([x, z]: WalkPoint) {
  const { width, depth, gateZ, gateWidth, standWidth, standFront, standAisles, aisleWidth } =
    STADIUM;
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(z) ||
    Math.abs(x) > width / 2 - 1.2 ||
    Math.abs(z) > depth / 2 - 1
  )
    return false;
  if (Math.abs(z - gateZ) < 0.85 && Math.abs(x) > gateWidth / 2 - 0.5) return false;
  if (z < standFront && z >= standTop - 3 && Math.abs(x) <= standWidth / 2 + 0.4) {
    return (
      Math.abs(x) <= standWidth / 2 - 0.45 &&
      (z <= standTop - 0.45 ||
        standAisles.some((aisle) => Math.abs(x - aisle) <= aisleWidth / 2 - 0.4))
    );
  }
  if (z < standTop - 3 && z > standTop - 4 && Math.abs(x) <= standWidth / 2 + 0.4) return false;
  return obstacles.every(
    (item) =>
      Math.abs(x - item.x) > item.width / 2 + 0.38 || Math.abs(z - item.z) > item.depth / 2 + 0.38,
  );
}

export function stadiumStandingHeight([x, z]: WalkPoint) {
  const { aisleWidth, standAisles, rise, standFront, standRows, standWidth, tread } = STADIUM;
  if (Math.abs(x) > standWidth / 2 || z > standFront + 0.58 || z < standTop - 3) return 0;
  const row = Math.min(standRows, Math.floor((standFront - z) / tread) + 1);
  if (row < standRows && standAisles.some((aisle) => Math.abs(x - aisle) <= aisleWidth / 2)) {
    const nextFront = standFront - row * tread;
    if (z <= nextFront + 0.29) return (row + 2 / 3) * rise;
    if (z <= nextFront + 0.58) return (row + 1 / 3) * rise;
  }
  return row * rise;
}

export function stadiumWorldPoint([x, z]: WalkPoint): RoomPoint {
  return [x, stadiumStandingHeight([x, z]) + 0.04, z];
}

function segmentClear(from: WalkPoint, to: WalkPoint) {
  const count = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) * 5));
  for (let step = 0; step <= count; step++) {
    const t = step / count;
    if (!isStadiumWalkable([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]))
      return false;
  }
  return true;
}

export function stadiumRoute(from: WalkPoint, to: WalkPoint): RoomPoint[] | null {
  if (!isStadiumWalkable(from) || !isStadiumWalkable(to)) return null;
  const unit = 2;
  const scale = ([x, z]: WalkPoint): WalkPoint => [x / unit, z / unit];
  const unscale = ([x, z]: WalkPoint): WalkPoint => [x * unit, z * unit];
  const route = segmentClear(from, to)
    ? [from, to]
    : findGridWalkPath(
        scale(from),
        scale(to),
        (point) => isStadiumWalkable(unscale(point)),
        21_000,
      )?.map(unscale);
  if (!route) return null;
  return route.slice(1).flatMap((point, i) => {
    const previous = route[i]!;
    if (stadiumStandingHeight(point) === stadiumStandingHeight(previous))
      return [stadiumWorldPoint(point)];
    const steps = Math.max(1, Math.ceil(Math.abs(point[1] - previous[1]) * 2));
    return Array.from({ length: steps }, (_, step) => {
      const t = (step + 1) / steps;
      return stadiumWorldPoint([
        previous[0] + (point[0] - previous[0]) * t,
        previous[1] + (point[1] - previous[1]) * t,
      ]);
    });
  });
}
