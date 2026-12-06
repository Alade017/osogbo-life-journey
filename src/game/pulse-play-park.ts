import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const pulsePlayPark = {
  slug: "neighborhood-play-park" as const,
  name: "Pulse Play Park",
  spawn: [0, 13] as WalkPoint,
  doorZ: -6,
  outsideDoor: [7, -5] as WalkPoint,
  insideDoor: [7, -7] as WalkPoint,
};

export const parkFeatures = {
  towers: { x: -8, z: -4, width: 8, depth: 6 },
  swings: { x: 8, z: 2, width: 5, depth: 4 },
  splash: { x: -5.5, z: 6, width: 6, depth: 5.5 },
  pergola: { x: 11.5, z: 10, width: 4, depth: 3 },
  pitch: { x: -9, z: -11.5, width: 10, depth: 6 },
  pavilion: { x: 7, z: -11, width: 13, depth: 10 },
  counter: { x: 3.75, z: -12.7, width: 4, depth: 1.4 },
  lounge: { x: 10.7, z: -9.8, width: 3.2, depth: 3.2 },
} as const;

export const parkTrees: [number, number][] = [
  [-14, -13],
  [-14, -7],
  [-14, 1],
  [-14, 8],
  [-12, 11],
  [-9, 12],
  [12, 13],
  [14, 5],
  [14, -4],
  [14, -13],
  [1, -14],
  [-2, -14],
  [-11, -15],
];

export const restroomWalls = [
  { x: 8.1, z: -14.78, width: 0.16, depth: 2.44 },
  { x: 10.5, z: -14.78, width: 0.14, depth: 2.44 },
  ...[8.43, 10.53, 12.66].map((x) => ({ x, z: -13.55, width: 0.67, depth: 0.18 })),
];

export type ParkArea = "grounds" | "pavilion";
export const parkStops = {
  grounds: [
    { id: "playground", label: "Playground", point: [-3, -3.5] },
    { id: "swings", label: "Swings", point: [4.5, 2] },
    { id: "splash", label: "Splash pad", point: [-1.5, 6] },
    { id: "seating", label: "Shaded seating", point: [8.5, 10] },
    { id: "football", label: "Football pitch", point: [-3, -11.5] },
  ],
  pavilion: [
    { id: "snack-bar", label: "Snack bar", point: [4, -11] },
    { id: "lounge", label: "Pavilion lounge", point: [8, -9.5] },
    { id: "restrooms", label: "Restrooms", point: [9.5, -14.5] },
  ],
} as const satisfies Record<ParkArea, readonly { id: string; label: string; point: WalkPoint }[]>;

export type ParkStop = (typeof parkStops)[ParkArea][number];

const groundsObstacles = [
  parkFeatures.towers,
  parkFeatures.swings,
  parkFeatures.pavilion,
  { x: 11.5, z: 10.8, width: 3.4, depth: 0.85 },
  ...parkTrees.map(([x, z]) => ({ x, z, width: 2.1, depth: 1.5 })),
  ...[-9, 9].map((x) => ({ x, z: 12.65, width: 9.4, depth: 0.52 })),
  ...[-4.6, 4.6].flatMap((x) =>
    [-0.96, 0.96].map((z) => ({
      x: parkFeatures.pitch.x + x,
      z: parkFeatures.pitch.z + z,
      width: 0.08,
      depth: 0.08,
    })),
  ),
  ...[-1.75, 1.75].flatMap((x) =>
    [-1.25, 1.25].map((z) => ({
      x: 11.5 + x,
      z: 10 + z,
      width: 0.17,
      depth: 0.17,
    })),
  ),
  ...[-2.75, 2.75].map((x) => ({ x, z: 12.6, width: 0.62, depth: 0.7 })),
];
const indoorObstacles = [
  parkFeatures.counter,
  parkFeatures.lounge,
  ...restroomWalls,
  ...[9.35, 11.7].map((x) => ({ x, z: -15.48, width: 0.64, depth: 0.57 })),
  { x: 3.75, z: -15.42, width: 4, depth: 0.62 },
];
const clearance = 0.25;

export function canWalkInPark(area: ParkArea, [x, z]: WalkPoint) {
  if (
    area === "grounds"
      ? x < -14.5 || x > 14.5 || z < -15 || z > 14
      : x < 0.9 || x > 13.1 || z < -15.55 || z > -6.35
  )
    return false;
  return (area === "grounds" ? groundsObstacles : indoorObstacles).every(
    (feature) =>
      Math.abs(x - feature.x) > feature.width / 2 + clearance ||
      Math.abs(z - feature.z) > feature.depth / 2 + clearance,
  );
}

export function routeInPark(area: ParkArea, from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (point) => canWalkInPark(area, point));
}
