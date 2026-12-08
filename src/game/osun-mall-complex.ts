import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

/** The mall is one larger ground floor; every section sits on this single level. */
export const MALL_LEVELS = [{ name: "Ground floor", y: 0 }] as const;

export type MallLevel = 0;
export type MallRoomPoint = { level: MallLevel; point: WalkPoint };
export type MallFootprint = { x: number; z: number; width: number; depth: number };

/** Building footprint: 37 m wide and 46 m deep, fronted by the forecourt at z 12. */
export const MALL_COMPLEX = {
  width: 37,
  depth: 46,
  centerZ: -11,
  frontEdge: 12,
  backEdge: -34,
  spawn: [0, 17.5] as WalkPoint,
};

/**
 * The food court, fashion and arcade are authored as one band near z 0 in
 * `mallShopFixtures` and moved to the back of the floor by this offset.
 */
export const MALL_BACK_SHIFT_Z = -16;

export const mallStops = [
  { id: "entrance", level: 0, label: "Mall entrance", point: [0, 10] },
  { id: "directory", level: 0, label: "Information desk", point: [0, 7] },
  { id: "electronics", level: 0, label: "Electronics", point: [13, 1.5] },
  { id: "food", level: 0, label: "Food court", point: [-12.5, -16] },
  { id: "fashion", level: 0, label: "Fashion", point: [12.5, -22] },
  { id: "arcade", level: 0, label: "Arcade", point: [12.5, -11] },
] as const satisfies ReadonlyArray<MallRoomPoint & { id: string; label: string }>;

export type MallStop = (typeof mallStops)[number]["id"];
export const mallStopById = Object.fromEntries(mallStops.map((stop) => [stop.id, stop])) as {
  [Id in MallStop]: Extract<(typeof mallStops)[number], { id: Id }>;
};

export const MALL_PARKED_CARS = [-14.5, -10.5, 10.5, 14.5].map((x) => ({
  x,
  z: 14.8,
  width: 2.45,
  depth: 4.3,
}));
export const mallLoadingBay = { x: 22.7, z: 1.5, width: 5.9, depth: 9 };
export const mallEntryPanels = [-1, 1].map((side) => ({
  x: side * 3.13,
  z: 11.55,
  width: 1.15,
  depth: 0.22,
}));

/** Fixtures in the authored band; use `mallBackZone` for the shifted positions. */
export const mallShopFixtures = {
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
};

/** A footprint from the authored band, moved to its place at the back of the floor. */
export function mallBackZone<T extends MallFootprint>(rect: T): T {
  return { ...rect, z: rect.z + MALL_BACK_SHIFT_Z };
}

/** Forecourt planters at the front of the mall. */
export const mallPlanters = [
  { x: -6.7, z: 16.6, width: 2.1, depth: 2.35 },
  { x: 6.7, z: 16.6, width: 2.1, depth: 2.35 },
];

/** Everything on the floor that walkers must go around. */
const furniture: readonly MallFootprint[] = [
  ...MALL_PARKED_CARS,
  ...mallEntryPanels,
  ...mallPlanters,
  ...mallShopFixtures.electronics,
  mallShopFixtures.directory,
  ...mallShopFixtures.foodTables.map(mallBackZone),
  mallBackZone(mallShopFixtures.foodCounter),
  ...mallShopFixtures.fashion.map(mallBackZone),
  ...mallShopFixtures.fashionDisplays.map(mallBackZone),
  mallBackZone(mallShopFixtures.arcadeScreen),
  ...mallShopFixtures.arcadeSeats.map(mallBackZone),
  ...mallShopFixtures.arcade.map(mallBackZone),
];

function nearFootprint([x, z]: WalkPoint, rect: MallFootprint) {
  return (
    Math.abs(x - rect.x) <= rect.width / 2 + 0.29 && Math.abs(z - rect.z) <= rect.depth / 2 + 0.29
  );
}

export function canWalkInMallComplex(_level: MallLevel, point: WalkPoint) {
  const [x, z] = point;
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (Math.abs(x) > MALL_COMPLEX.width / 2 - 0.5) return false;
  if (z < MALL_COMPLEX.backEdge + 0.5 || z > 18.5) return false;
  return furniture.every((obstacle) => !nearFootprint(point, obstacle));
}

export function routeInMallComplex(level: MallLevel, from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (point) => canWalkInMallComplex(level, point), 6500);
}
