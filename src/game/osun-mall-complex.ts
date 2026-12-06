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
  wingInnerEdge: 10.4,
  wingFront: 13.5,
  atriumFront: 11.1,
  upperAtriumFront: 9.2,
  atriumWidth: 11,
  atriumDepth: 10.6,
  spawn: [0, 17.5] as WalkPoint,
};

export const mallStops = [
  { id: "entrance", level: 0, label: "Mall entrance", point: [0, 10] },
  { id: "pickup", level: 0, label: "InRide pickup", point: [0, 17.5] },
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
export const mallParkingColumns = [-17.2, -10.7, -3.6, 3.6, 10.7, 17.2].flatMap((x) =>
  [-9.7, 11.3].map((z) => ({ x, z, width: 0.5, depth: 0.5 })),
);
export const mallUnderCoverCars = [-16, -12.8, -9.6].map((x) => ({
  x,
  z: 8,
  width: 2.25,
  depth: 4.25,
}));
export const mallLoadingBay = { x: 14.3, z: 1.5, width: 5.9, depth: 9 };
export const mallEntryPanels = [-1, 1].map((side) => ({
  x: side * 3.13,
  z: 11.55,
  width: 1.15,
  depth: 0.22,
}));

export const mallShopFixtures = {
  groceryDisplays: [-16.8, -14.4, -12, -9.9].map((x) => ({ x, z: -6, width: 1.15, depth: 5.5 })),
  groceryCheckout: { x: -15.7, z: 3.1, width: 3.3, depth: 0.9 },
  electronics: [
    { x: 15.35, z: -4.8, width: 3.9, depth: 1.5 },
    { x: 15.4, z: 5.15, width: 3.65, depth: 2.25 },
    { x: 17.3, z: -0.7, width: 1.65, depth: 4.65 },
    { x: 12, z: -1.8, width: 1.9, depth: 1.3 },
    { x: 16.4, z: 9.75, width: 2.5, depth: 1.25 },
  ],
  directory: { x: 0, z: 4.95, width: 3.35, depth: 1.15 },
  foodTables: [-16.6, -13.8, -11].flatMap((x) =>
    [-5.6, -2.5, 3.25, 7.2].map((z) => ({ x, z, width: 1.92, depth: 2.27 })),
  ),
  foodCounter: { x: -13.8, z: -9.15, width: 7.3, depth: 1.65 },
  fashion: [
    ...[12, 15.9].map((x) => ({ x, z: -9, width: 2.7, depth: 1.45 })),
    { x: 16.5, z: -3.6, width: 2.65, depth: 1.45 },
  ],
  fashionDisplays: [
    { x: 11, z: -3, width: 1.3, depth: 1.2 },
    { x: 15.9, z: 0.6, width: 2.9, depth: 1.25 },
  ],
  arcadeScreen: { x: 15.55, z: 2.3, width: 5.2, depth: 0.55 },
  arcadeSeats: [
    { x: 15.75, z: 4.15, width: 2.9, depth: 0.8 },
    { x: 15.75, z: 6.25, width: 2.9, depth: 0.8 },
  ],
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
  [
    ...MALL_PARKED_CARS,
    ...mallUnderCoverCars,
    ...mallParkingColumns,
    ...mallEntryPanels,
    ...mallPlanters,
    mallLoadingBay,
  ],
  [
    ...mallShopFixtures.groceryDisplays,
    mallShopFixtures.groceryCheckout,
    ...mallShopFixtures.electronics,
    mallShopFixtures.directory,
  ],
  mallShopFixtures.mezzanine,
  [
    ...mallShopFixtures.foodTables,
    mallShopFixtures.foodCounter,
    ...mallShopFixtures.fashion,
    ...mallShopFixtures.fashionDisplays,
    mallShopFixtures.arcadeScreen,
    ...mallShopFixtures.arcadeSeats,
    ...mallShopFixtures.arcade,
  ],
];

export function mallDeckFront(level: MallLevel) {
  return level === 3 ? MALL_COMPLEX.upperAtriumFront : MALL_COMPLEX.atriumFront;
}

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
    z >
      (level === 0
        ? 18.5
        : (Math.abs(x) >= MALL_COMPLEX.wingInnerEdge + 0.35
            ? MALL_COMPLEX.wingFront
            : mallDeckFront(level)) - 0.5)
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
