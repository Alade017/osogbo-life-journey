import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const MALL_LEVELS = [
  { name: "Parking and entrance", y: 0 },
  { name: "Main retail floor", y: 4.35 },
  { name: "Mezzanine", y: 8.7 },
  { name: "Food court and shops", y: 13.05 },
] as const;

export type MallLevel = 0 | 1 | 2 | 3;
export type MallRoomPoint = { level: MallLevel; point: WalkPoint };
export type MallFootprint = { x: number; z: number; width: number; depth: number };

export const MALL_COMPLEX = {
  width: 37,
  depth: 24,
  atriumWidth: 11,
  atriumDepth: 10.6,
  spawn: [0, 17.5] as WalkPoint,
};

export const mallStops = [
  { id: "entrance", level: 0, label: "Mall entrance", point: [0, 10] },
  { id: "pickup", level: 0, label: "Okada pickup", point: [0, 17.5] },
  { id: "directory", level: 1, label: "Information desk", point: [0, 7] },
  { id: "supermarket", level: 1, label: "Supermarket", point: [-13, -0.5] },
  { id: "electronics", level: 1, label: "Electronics", point: [13, 1.5] },
  { id: "balcony", level: 2, label: "Atrium balcony", point: [0, 7] },
  { id: "food", level: 3, label: "Food court", point: [-12.5, 0] },
  { id: "fashion", level: 3, label: "Fashion", point: [12.5, -6] },
  { id: "arcade", level: 3, label: "Arcade", point: [12.5, 5] },
] as const satisfies ReadonlyArray<MallRoomPoint & { id: string; label: string }>;

export type MallStop = (typeof mallStops)[number]["id"];
export const mallStopById = Object.fromEntries(mallStops.map((stop) => [stop.id, stop])) as {
  [Id in MallStop]: Extract<(typeof mallStops)[number], { id: Id }>;
};

export const mallEscalators = [
  { from: 0, to: 1, x: -7.7, lowerZ: 7.6, upperZ: -5.6 },
  { from: 1, to: 2, x: 7.7, lowerZ: -5.6, upperZ: 7.6 },
  { from: 2, to: 3, x: -7.7, lowerZ: 7.6, upperZ: -5.6 },
] as const satisfies ReadonlyArray<{
  from: MallLevel;
  to: MallLevel;
  x: number;
  lowerZ: number;
  upperZ: number;
}>;

export type MallEscalator = (typeof mallEscalators)[number];
export const MALL_ESCALATOR_WIDTH = 2.1;
export const MALL_PARKED_CARS = [-14.5, -10.5, 10.5, 14.5].map((x) => ({
  x,
  z: 14.8,
  width: 2.45,
  depth: 4.3,
}));
export const mallShopFixtures = {
  groceryDisplays: [-16, -12.8].map((x) => ({ x, z: -4.6, width: 1.25, depth: 4.3 })),
  electronics: [
    { x: 15.35, z: -4.8, width: 3.9, depth: 1.5 },
    { x: 15.4, z: 5.15, width: 3.65, depth: 2.25 },
  ],
  directory: { x: 0, z: 4.95, width: 3.35, depth: 1.15 },
  foodTables: [-16.1, -12.7, -9.8].flatMap((x) =>
    [-4.9, 2.5].map((z) => ({ x, z, width: 1.92, depth: 2.27 })),
  ),
  foodCounter: { x: -13.8, z: -9.15, width: 7.3, depth: 1.65 },
  fashion: [12, 15.9].map((x) => ({ x, z: -9, width: 2.7, depth: 1.45 })),
  arcade: [11.8, 14.1, 16.4].map((x) => ({ x, z: 8.1, width: 1.45, depth: 1.42 })),
  mezzanine: [-13.6, 13.6].map((x) => ({ x, z: 6.2, width: 4.15, depth: 1.4 })),
};

export const mallPlanters = [
  { x: -6.7, z: 16.6, width: 2.1, depth: 2.35 },
  { x: 6.7, z: 16.6, width: 2.1, depth: 2.35 },
  { x: -17.1, z: 8.4, width: 1.6, depth: 3.2 },
  { x: 17.1, z: 8.4, width: 1.6, depth: 3.2 },
];

const furniture = [
  [...MALL_PARKED_CARS, ...mallPlanters],
  [
    ...mallShopFixtures.groceryDisplays,
    ...mallShopFixtures.electronics,
    mallShopFixtures.directory,
  ],
  mallShopFixtures.mezzanine,
  [
    ...mallShopFixtures.foodTables,
    mallShopFixtures.foodCounter,
    ...mallShopFixtures.fashion,
    ...mallShopFixtures.arcade,
  ],
];

function nearFootprint([x, z]: WalkPoint, rect: MallFootprint) {
  return (
    Math.abs(x - rect.x) <= rect.width / 2 + 0.29 && Math.abs(z - rect.z) <= rect.depth / 2 + 0.29
  );
}

export function mallEscalatorLanding(escalator: MallEscalator, level: MallLevel): WalkPoint {
  const sign = Math.sign(escalator.lowerZ - escalator.upperZ);
  return level === escalator.from
    ? [escalator.x, escalator.lowerZ + sign * 0.9]
    : [escalator.x, escalator.upperZ - sign * 0.9];
}

function escalatorFootprint(escalator: MallEscalator) {
  return {
    x: escalator.x,
    z: (escalator.lowerZ + escalator.upperZ) / 2,
    width: MALL_ESCALATOR_WIDTH,
    depth: Math.abs(escalator.lowerZ - escalator.upperZ),
  };
}

export function canWalkInMallComplex(level: MallLevel, point: WalkPoint) {
  const [x, z] = point;
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(z) ||
    Math.abs(x) > MALL_COMPLEX.width / 2 - 0.5 ||
    z < -MALL_COMPLEX.depth / 2 + 0.5 ||
    z > (level === 0 ? 18.5 : 11.5)
  )
    return false;
  if (
    level >= 2 &&
    nearFootprint(point, {
      x: 0,
      z: 0,
      width: MALL_COMPLEX.atriumWidth,
      depth: MALL_COMPLEX.atriumDepth,
    })
  )
    return false;
  if (level === 0 && Math.abs(z - 11.7) < 0.55 && Math.abs(x) > 2.55) return false;
  if (
    mallEscalators.some(
      (escalator) =>
        (escalator.from === level || escalator.to === level) &&
        nearFootprint(point, escalatorFootprint(escalator)),
    )
  )
    return false;
  return furniture[level]!.every((obstacle) => !nearFootprint(point, obstacle));
}

export function routeInMallComplex(level: MallLevel, from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (point) => canWalkInMallComplex(level, point), 6500);
}

export function mallEscalatorBetween(level: MallLevel, direction: 1 | -1) {
  return mallEscalators.find((escalator) =>
    direction === 1 ? escalator.from === level : escalator.to === level,
  );
}
