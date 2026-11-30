import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const SPORTS_GROUND = {
  width: 43,
  depth: 34,
  spawn: [2, 15.5] as WalkPoint,
};

type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };
type Fence = { from: WalkPoint; to: WalkPoint; height: number };
export const pitch = { minX: -19.5, maxX: -1, minZ: -12.5, maxZ: 11.5 } satisfies Bounds;
export const court = { minX: 6, maxX: 19.5, minZ: -13.5, maxZ: -0.5 } satisfies Bounds;
export const gym = { minX: 6, maxX: 19.5, minZ: 4, maxZ: 13 } satisfies Bounds;

export const sportsGates = {
  compound: [0.25, 3.75],
  pitch: [-0.75, 2.25],
  court: [-8.75, -5.75],
  gym: [7.0, 10],
} as const;

function enclosure(
  box: Bounds,
  opening: readonly [number, number],
  side: "left" | "right",
  height: number,
): Fence[] {
  const { minX, maxX, minZ, maxZ } = box;
  const gateX = side === "left" ? minX : maxX;
  const closedX = side === "left" ? maxX : minX;
  return [
    { from: [minX, minZ], to: [maxX, minZ], height },
    { from: [minX, maxZ], to: [maxX, maxZ], height },
    { from: [closedX, minZ], to: [closedX, maxZ], height },
    { from: [gateX, minZ], to: [gateX, opening[0]], height },
    { from: [gateX, opening[1]], to: [gateX, maxZ], height },
  ];
}

export const sportsFences: Fence[] = [
  { from: [-21, -16.5], to: [21, -16.5], height: 1.55 },
  { from: [-21, -16.5], to: [-21, 16.5], height: 1.55 },
  { from: [21, -16.5], to: [21, 16.5], height: 1.55 },
  { from: [-21, 16.5], to: [sportsGates.compound[0], 16.5], height: 1.55 },
  { from: [sportsGates.compound[1], 16.5], to: [21, 16.5], height: 1.55 },
  ...enclosure(pitch, sportsGates.pitch, "right", 2.38),
  ...enclosure(court, sportsGates.court, "left", 1.84),
];
export const gymWalls = enclosure(gym, sportsGates.gym, "left", 2.7);

export const sportsDestinations = [
  { id: "pitch", label: "Football pitch", point: [-7, 1] },
  { id: "court", label: "Tennis court", point: [9.5, -7] },
  { id: "gym", label: "Gym centre", point: [9, 8.5] },
  { id: "stand", label: "Spectator stand", point: [-14, 12.5] },
  { id: "benches", label: "Team benches", point: [0.5, -3.5] },
] as const satisfies ReadonlyArray<{ id: string; label: string; point: WalkPoint }>;

export const gymMachines = [
  { kind: "treadmill", x: 9, z: 5.65, width: 0.95, depth: 2.1 },
  { kind: "treadmill", x: 11.2, z: 5.65, width: 0.95, depth: 2.1 },
  { kind: "rack", x: 15.05, z: 5.6, width: 1.5, depth: 1.65 },
  { kind: "rack", x: 17.65, z: 5.6, width: 1.5, depth: 1.65 },
  { kind: "bench", x: 10.8, z: 11.25, width: 1.05, depth: 1.9 },
  { kind: "bench", x: 13.55, z: 11.25, width: 1.05, depth: 1.9 },
  { kind: "rack", x: 17.55, z: 11.26, width: 1.5, depth: 1.72 },
] as const;

const obstacles = [
  ...gymMachines,
  { x: -14, z: 14.3, width: 7.5, depth: 1.85 },
  { x: -0.15, z: -5.8, width: 1.45, depth: 3.1 },
  { x: 12.9, z: -7, width: 0.1, depth: 10.9 },
  { x: -10.25, z: -11.96, width: 5.8, depth: 0.51 },
  { x: -10.25, z: 10.97, width: 5.8, depth: 0.51 },
  { x: -18.4, z: -11.9, width: 0.36, depth: 0.36 },
  { x: -18.4, z: 10.9, width: 0.36, depth: 0.36 },
];

export function insideSportsGym([x, z]: WalkPoint) {
  return x > gym.minX && x < gym.maxX && z > gym.minZ && z < gym.maxZ;
}

function nearFence(x: number, z: number, { from, to }: Fence) {
  return (
    x >= Math.min(from[0], to[0]) - 0.28 &&
    x <= Math.max(from[0], to[0]) + 0.28 &&
    z >= Math.min(from[1], to[1]) - 0.28 &&
    z <= Math.max(from[1], to[1]) + 0.28
  );
}

export function sportsGroundRoute(from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(
    from,
    to,
    ([x, z]) => {
      if (Math.abs(x) > 20.5 || Math.abs(z) > 16) return false;
      if (
        sportsFences.some((fence) => nearFence(x, z, fence)) ||
        gymWalls.some((fence) => nearFence(x, z, fence))
      )
        return false;
      return obstacles.every(
        (item) =>
          Math.abs(x - item.x) > item.width / 2 + 0.27 ||
          Math.abs(z - item.z) > item.depth / 2 + 0.27,
      );
    },
    7000,
  );
}

export type SportsDestination = (typeof sportsDestinations)[number]["id"];
