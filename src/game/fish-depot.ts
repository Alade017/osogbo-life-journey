import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";
import type { DepotFixture } from "./wholesale-depot";

export const FISH_DEPOT_SLUG = "fish-market-depot";
export const FISH_DEPOT_NAME = "Fish Market Depot";
export const FISH_MARKET_LOCATION = "fish-market";

export const fishDepot = {
  x: 16,
  width: 11.4,
  front: 6,
  back: -4.8,
  doors: {
    market: { outside: [16, 7.2], inside: [16, 5.15] },
    dispatch: { outside: [22.5, 2.9], inside: [20.75, 2.9] },
  } satisfies Record<string, { outside: WalkPoint; inside: WalkPoint }>,
  counter: { x: 12, z: 1.5, width: 1.15, depth: 3.3 },
  displays: [14.4, 16.85].map((x) => ({ x, z: 0.8, width: 1.05, depth: 4.8 })),
  freezer: [
    { x: 14, z: -2.25, width: 5.2, depth: 0.1 },
    { x: 11.4, z: -3.52, width: 0.1, depth: 2.55 },
    { x: 16.6, z: -4.1, width: 0.12, depth: 1.4 },
    { x: 13.55, z: -4.03, width: 4.2, depth: 0.91 },
  ],
  utility: [
    { x: 20.45, z: -1.85, width: 2.45, depth: 0.14 },
    { x: 19.23, z: -3, width: 0.14, depth: 2.45 },
    { x: 21.03, z: -3.7, width: 0.85, depth: 1 },
  ],
  pallets: [
    { x: 20.35, z: 4.9, width: 1.15, depth: 0.95 },
    { x: 20.35, z: 0.55, width: 1.15, depth: 0.95 },
  ],
  truck: { x: 24.6, z: -0.1, width: 5.9, depth: 2.25 },
  marketStalls: { x: 12.65, z: 12.85, width: 7.3, depth: 0.92 },
  yardStock: [
    { x: 22.7, z: 4.85, width: 1.05, depth: 0.85 },
    { x: 24.15, z: 4.85, width: 1.05, depth: 0.85 },
  ],
};

export const fishDepotStops = [
  { id: "orders", label: "Wholesale counter", point: [13.15, 3.7] },
  { id: "display", label: "Fresh fish displays", point: [15.6, 0.8] },
  { id: "cold", label: "Cold room", point: [16, -3] },
  { id: "dispatch", label: "Dispatch staging", point: [19, 3.65] },
] as const satisfies ReadonlyArray<{ id: string; label: string; point: WalkPoint }>;

export type FishDepotStop = (typeof fishDepotStops)[number]["id"];
export type FishDepotDoor = keyof typeof fishDepot.doors;

export function clearDepotFixtures([x, z]: WalkPoint, fixtures: readonly DepotFixture[]) {
  return fixtures.every(
    ({ x: fx, z: fz, width, depth }) =>
      Math.abs(x - fx) >= width / 2 + 0.27 || Math.abs(z - fz) >= depth / 2 + 0.27,
  );
}

const depotObstacles = [
  fishDepot.counter,
  ...fishDepot.displays,
  ...fishDepot.freezer,
  ...fishDepot.utility,
  ...fishDepot.pallets,
];

export function fishDepotRoute(from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (point) => {
    const [x, z] = point;
    return (
      Math.abs(x - fishDepot.x) <= fishDepot.width / 2 - 0.32 &&
      z >= fishDepot.back + 0.32 &&
      z <= fishDepot.front - 0.32 &&
      clearDepotFixtures(point, depotObstacles)
    );
  });
}

export function isFishMarketCourtyardPoint([x, z]: WalkPoint) {
  const mainYard = x >= -9.5 && x <= 25.9 && z >= 6.5 && z <= 12.5;
  const loadingYard = x >= 22.1 && x <= 25.9 && z >= 1.6 && z <= 6.5;
  return (
    (mainYard || loadingYard) &&
    clearDepotFixtures([x, z], [...fishDepot.yardStock, fishDepot.marketStalls])
  );
}
