import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

/** Two storeys: retail and services below, the food court, cinema and arcade above. */
export const MALL_LEVELS = [
  { name: "Ground floor", y: 0 },
  { name: "First floor", y: 4.35 },
] as const;

export type MallLevel = 0 | 1;
export type MallRoomPoint = { level: MallLevel; point: WalkPoint };
export type MallFootprint = { x: number; z: number; width: number; depth: number };

/** Building footprint 37 m x 46 m, with the forecourt in front at z 12. */
export const MALL_COMPLEX = {
  width: 37,
  depth: 46,
  centerZ: -11,
  frontEdge: 12,
  backEdge: -34,
  ceiling: 8.2,
  spawn: [0, 17.5] as WalkPoint,
};

export type MallStop = (typeof mallStops)[number]["id"];

/** Walkable destinations. Food, cinema and arcade stops are on the first floor. */
export const mallStops = [
  { id: "entrance", level: 0, label: "Mall entrance", point: [0, 10] },
  { id: "directory", level: 0, label: "Information desk", point: [0, 7] },
  { id: "supermarket", level: 0, label: "Supermarket", point: [-11.5, -22] },
  { id: "pharmacy", level: 0, label: "Pharmacy", point: [-13, -4.5] },
  { id: "fashion", level: 0, label: "Fashion", point: [-13, 6] },
  { id: "electronics", level: 0, label: "Electronics", point: [13, 1.5] },
  { id: "food-jollof-corner", level: 1, label: "Jollof Corner", point: [-15, -26] },
  { id: "food-amala-bowl", level: 1, label: "Amala Bowl", point: [-12, -26] },
  { id: "food-small-chops", level: 1, label: "Small Chops Stall", point: [-9, -26] },
  { id: "food-suya-grill", level: 1, label: "Suya Grill", point: [-6, -26] },
  { id: "food-juice-bar", level: 1, label: "Fresh Juice Bar", point: [-3, -26] },
  { id: "food-cafe", level: 1, label: "Canopy Cup Cafe", point: [0, -26] },
  { id: "cinema-box-office", level: 1, label: "Cinema box office", point: [6, -19] },
  { id: "arcade-1", level: 1, label: "Arcade cabinet 1", point: [7, -2] },
  { id: "arcade-2", level: 1, label: "Arcade cabinet 2", point: [10, -2] },
  { id: "arcade-3", level: 1, label: "Arcade cabinet 3", point: [13, -2] },
  { id: "arcade-4", level: 1, label: "Arcade cabinet 4", point: [16, -2] },
] as const satisfies ReadonlyArray<MallRoomPoint & { id: string; label: string }>;

export const mallStopById = Object.fromEntries(mallStops.map((stop) => [stop.id, stop])) as {
  [Id in MallStop]: Extract<(typeof mallStops)[number], { id: Id }>;
};

/** Food court counters, each one a game place with a menu price. */
export const mallFoodCounters = [
  { stop: "food-jollof-corner", place: "osun-mall-jollof-corner", x: -15, z: -28.5 },
  { stop: "food-amala-bowl", place: "osun-mall-amala-bowl", x: -12, z: -28.5 },
  { stop: "food-small-chops", place: "osun-mall-small-chops", x: -9, z: -28.5 },
  { stop: "food-suya-grill", place: "osun-mall-suya-grill", x: -6, z: -28.5 },
  { stop: "food-juice-bar", place: "osun-mall-juice-bar", x: -3, z: -28.5 },
  { stop: "food-cafe", place: "osun-mall-cafe", x: 0, z: -28.5 },
] as const;

/** Four-seat-per-row tables: each table has a seat either side. */
export const mallFoodTables: readonly MallFootprint[] = [-14, -9, -4].flatMap((x) =>
  [-22, -18, -14].map((z) => ({ x, z, width: 1.2, depth: 1.2 })),
);

export type MallSeat = { id: string; point: WalkPoint; facing: number };
/** Two seats per food court table, on either side. */
export const mallDiningSeats: readonly MallSeat[] = mallFoodTables.flatMap((table) =>
  [-1, 1].map((side) => ({
    id: `dine-${table.x}-${table.z}-${side}`,
    point: [table.x + side * 1.25, table.z] as WalkPoint,
    facing: side > 0 ? -Math.PI / 2 : Math.PI / 2,
  })),
);

/** Cinema auditorium: three rows of four seats facing the screen. */
export const mallCinemaSeats: readonly MallSeat[] = [-29, -26, -23].flatMap((z) =>
  [7, 10, 13, 16].map((x) => ({
    id: `film-${x}-${z}`,
    point: [x, z] as WalkPoint,
    facing: Math.PI,
  })),
);

export const mallArcadeCabinets = [
  { stop: "arcade-1", x: 7, z: -4, label: "Racing Rush" },
  { stop: "arcade-2", x: 10, z: -4, label: "Street Fighter Lite" },
  { stop: "arcade-3", x: 13, z: -4, label: "Dance Floor" },
  { stop: "arcade-4", x: 16, z: -4, label: "Puzzle Tower" },
] as const;

/** Ground-floor retail, all clear of the walkway and entrance. */
export const mallShopFixtures = {
  electronics: [
    { x: 15.35, z: -4.8, width: 3.9, depth: 1.5 },
    { x: 15.4, z: 5.15, width: 3.65, depth: 2.25 },
    { x: 17.3, z: -0.7, width: 1.65, depth: 4.65 },
    { x: 12, z: -1.8, width: 1.9, depth: 1.3 },
    { x: 16.4, z: 9.75, width: 2.5, depth: 1.25 },
  ],
  directory: { x: 0, z: 4.95, width: 3.35, depth: 1.15 },
  supermarketGondolas: [
    { x: -15, z: -27, width: 1.2, depth: 6 },
    { x: -8, z: -27, width: 1.2, depth: 6 },
  ],
  supermarketCheckout: { x: -11.5, z: -19, width: 4, depth: 1.2 },
  pharmacyCounter: { x: -13, z: -7, width: 6, depth: 1.2 },
  pharmacyShelf: { x: -16.2, z: -10, width: 1.2, depth: 4 },
  fashionDisplay: { x: -13, z: 3, width: 5, depth: 1.2 },
  restrooms: { x: 15.5, z: -27, width: 4.6, depth: 6.4 },
  kiosks: [
    { x: -8, z: -6, width: 2, depth: 1.2 },
    { x: -4, z: -6, width: 2, depth: 1.2 },
  ],
  cinemaCounter: { x: 6, z: -16, width: 4, depth: 1.2 },
};

export const mallPlanters = [
  { x: -6.7, z: 16.6, width: 2.1, depth: 2.35 },
  { x: 6.7, z: 16.6, width: 2.1, depth: 2.35 },
];
export const MALL_PARKED_CARS = [-14.5, -10.5, 10.5, 14.5].map((x) => ({
  x,
  z: 14.8,
  width: 2.45,
  depth: 4.3,
}));
export const mallEntryPanels = [-1, 1].map((side) => ({
  x: side * 3.13,
  z: 11.55,
  width: 1.15,
  depth: 0.22,
}));
export const mallLoadingBay = { x: 22.7, z: 1.5, width: 5.9, depth: 9 };

export type MallEscalator = {
  from: MallLevel;
  to: MallLevel;
  x: number;
  lowerZ: number;
  upperZ: number;
};
export const mallEscalators: readonly MallEscalator[] = [
  { from: 0, to: 1, x: 0, lowerZ: -1.5, upperZ: -12.5 },
];
export const MALL_ESCALATOR_WIDTH = 2.1;

export function mallEscalatorLanding(escalator: MallEscalator, level: MallLevel): WalkPoint {
  const sign = Math.sign(escalator.lowerZ - escalator.upperZ);
  return level === escalator.from
    ? [escalator.x, escalator.lowerZ + sign * 0.9]
    : [escalator.x, escalator.upperZ - sign * 0.9];
}

export function mallEscalatorBetween(level: MallLevel, direction: 1 | -1) {
  return mallEscalators.find((escalator) =>
    direction === 1 ? escalator.from === level : escalator.to === level,
  );
}

const groundFurniture: readonly MallFootprint[] = [
  ...MALL_PARKED_CARS,
  ...mallEntryPanels,
  ...mallPlanters,
  ...mallShopFixtures.electronics,
  mallShopFixtures.directory,
  ...mallShopFixtures.supermarketGondolas,
  mallShopFixtures.supermarketCheckout,
  mallShopFixtures.pharmacyCounter,
  mallShopFixtures.pharmacyShelf,
  mallShopFixtures.fashionDisplay,
  mallShopFixtures.restrooms,
];
const firstFloorFurniture: readonly MallFootprint[] = [
  ...mallFoodCounters.map((counter) => ({ x: counter.x, z: counter.z, width: 2.2, depth: 1.4 })),
  ...mallFoodTables,
  ...mallShopFixtures.kiosks,
  mallShopFixtures.cinemaCounter,
  ...mallArcadeCabinets.map(({ x, z }) => ({ x, z, width: 1.2, depth: 1.2 })),
];
const furniture: readonly (readonly MallFootprint[])[] = [groundFurniture, firstFloorFurniture];

function escalatorFootprint(escalator: MallEscalator): MallFootprint {
  return {
    x: escalator.x,
    z: (escalator.lowerZ + escalator.upperZ) / 2,
    width: MALL_ESCALATOR_WIDTH,
    depth: Math.abs(escalator.lowerZ - escalator.upperZ),
  };
}

function nearFootprint([x, z]: WalkPoint, rect: MallFootprint) {
  return (
    Math.abs(x - rect.x) <= rect.width / 2 + 0.29 && Math.abs(z - rect.z) <= rect.depth / 2 + 0.29
  );
}

export function canWalkInMallComplex(level: MallLevel, point: WalkPoint) {
  const [x, z] = point;
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (Math.abs(x) > MALL_COMPLEX.width / 2 - 0.5) return false;
  if (z < MALL_COMPLEX.backEdge + 0.5 || z > 18.5) return false;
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
