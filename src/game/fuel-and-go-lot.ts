import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const FUEL_AND_GO = {
  shopSlug: "fuel-and-go-forecourt",
  entrance: -4,
  back: -14,
  storeWidth: 17,
  spawn: [0, 11.5] as WalkPoint,
  porch: [0, -3] as WalkPoint,
  shop: [0, -5.25] as WalkPoint,
};

export const fuelIslands = [-4.5, 4.5].map((x, index) => ({
  id: `pump-${index + 1}`,
  label: `Pump ${index + 1}`,
  x,
  z: 3.5,
  width: 1.45,
  depth: 3.5,
  approach: [x, 6.5] as WalkPoint,
}));
export const fuelPlanters = [
  { x: -10.5, z: 6.5, width: 2.35, depth: 10 },
  { x: 10.5, z: -0.5, width: 2.1, depth: 6 },
] as const;

export const martFixtures = [
  {
    id: "essentials",
    label: "Everyday essentials",
    x: -4.55,
    z: -8.65,
    width: 1.08,
    depth: 3.3,
    approach: [-3, -8.5],
  },
  { id: "snacks", label: "Snacks", x: -1.65, z: -9, width: 1.08, depth: 3.5, approach: [0, -9] },
  {
    id: "drinks",
    label: "Drinks cooler",
    x: -4.2,
    z: -12.9,
    width: 5.4,
    depth: 1,
    approach: [-4, -11.5],
  },
  {
    id: "checkout",
    label: "Checkout",
    x: 5,
    z: -6.4,
    width: 3.7,
    depth: 1.15,
    approach: [4.5, -5],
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
export type MartFixture = (typeof martFixtures)[number];
export const fuelParking: [number, number, number][] = [
  [8.55, 8.1, 0],
  [-8.15, -1.25, Math.PI],
];
const outside = [
  ...fuelIslands,
  ...fuelPlanters,
  ...fuelParking.map(([x, z]) => ({ x, z, width: 2.55, depth: 1.4 })),
];
const inside = [...martFixtures, { x: 5.4, z: -11.75, width: 4.1, depth: 3.85 }];

export function fuelRoute(from: WalkPoint, to: WalkPoint, inMart: boolean) {
  return findGridWalkPath(from, to, ([x, z]) => {
    if (
      inMart ? Math.abs(x) > 8 || z < -13.5 || z > -4.5 : Math.abs(x) > 11 || z < -3.5 || z > 12.5
    )
      return false;
    return (inMart ? inside : outside).every(
      (part) =>
        Math.abs(x - part.x) > part.width / 2 + 0.27 ||
        Math.abs(z - part.z) > part.depth / 2 + 0.27,
    );
  });
}
