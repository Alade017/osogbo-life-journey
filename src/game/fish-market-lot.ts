import { isFishMarketCourtyardPoint } from "./fish-depot";
import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const FISH_MARKET = {
  width: 18,
  depth: 12,
  front: 6,
  spawn: [0, 11] as WalkPoint,
  porch: [0, 7] as WalkPoint,
  hall: [0, 4.75] as WalkPoint,
};
export const fishMarketFixtures = [
  {
    id: "fresh",
    label: "Fresh fish counter",
    x: -4.95,
    z: 0.2,
    width: 1.85,
    depth: 5.2,
    approach: [-3.4, 0.5],
  },
  {
    id: "smoked",
    label: "Smoked fish stall",
    x: -1.7,
    z: 0.45,
    width: 1.6,
    depth: 4.6,
    approach: [0, 0.5],
  },
  {
    id: "scale",
    label: "Weighing counter",
    x: 5.4,
    z: 3.15,
    width: 4.45,
    depth: 1.15,
    approach: [5.5, 4.5],
  },
  {
    id: "wash",
    label: "Wash-down bay",
    x: 6.6,
    z: -1.1,
    width: 2.55,
    depth: 2.2,
    approach: [4.5, -1],
  },
] as const satisfies ReadonlyArray<{
  id: string;
  label: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  approach: WalkPoint;
}>;
export type FishMarketFixture = (typeof fishMarketFixtures)[number];

export const fishMarketPlanters = [
  { x: -6, z: 10, width: 2.95, depth: 2.55 },
  { x: 6, z: 10, width: 2.95, depth: 2.55 },
] as const;

const courtyardObstacles = [
  ...fishMarketPlanters,
  ...[-6, 6].map((x) => ({ x, z: 8.1, width: 2.55, depth: 0.68 })),
  { x: -3.65, z: 9.75, width: 1.05, depth: 0.4 },
];

export function fishMarketRoute(from: WalkPoint, to: WalkPoint, inHall: boolean) {
  return findGridWalkPath(from, to, ([x, z]) => {
    if (inHall ? Math.abs(x) > 8.45 || z < -2.65 || z > 5.5 : !isFishMarketCourtyardPoint([x, z]))
      return false;
    return (inHall ? fishMarketFixtures : courtyardObstacles).every(
      (item) =>
        Math.abs(x - item.x) > item.width / 2 + 0.27 ||
        Math.abs(z - item.z) > item.depth / 2 + 0.27,
    );
  });
}
