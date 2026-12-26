import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

type MarketFootprint = {
  x: number;
  z: number;
  width: number;
  depth: number;
};

export const OJA_OBA_MARKET = {
  width: 62,
  depth: 52,
  gateZ: 23,
  gateWidth: 8,
  spawn: [0, 25] as WalkPoint,
  courtyard: [0, 17] as WalkPoint,
  delivery: [0, -19] as WalkPoint,
};

export const ojaObaSectors = {
  produce: { label: "Fresh produce", shopSlug: "oja-oba-foodstuff", approach: [-9, 12] },
  staples: { label: "Grains & staples", shopSlug: "oja-oba-market", approach: [9, 12] },
  household: { label: "Household goods", shopSlug: "oja-oba-market", approach: [-9, -9] },
  textiles: { label: "Adire & textiles", shopSlug: "oja-oba-fashion", approach: [9, -9] },
} as const satisfies Record<string, { label: string; shopSlug: string; approach: WalkPoint }>;

export type OjaObaSector = keyof typeof ojaObaSectors;

export const ojaObaStalls = (Object.keys(ojaObaSectors) as OjaObaSector[]).flatMap((sector) => {
  const [x, z] = ojaObaSectors[sector].approach;
  return [x - 5, x, x + 5].map((stallX, index) => ({
    sector,
    id: `${sector}-${index}`,
    x: stallX,
    z: z - 3,
    width: 4,
    depth: 3.6,
    approach: [stallX, z] as WalkPoint,
  }));
});

export const ojaObaLandscaping: MarketFootprint[] = [
  { x: -22, z: 14, width: 5, depth: 4 },
  { x: 22, z: 14, width: 5, depth: 4 },
  { x: -22, z: -3, width: 5, depth: 4 },
  { x: 22, z: -3, width: 5, depth: 4 },
  { x: -9, z: 1, width: 5, depth: 2 },
  { x: 9, z: 1, width: 5, depth: 2 },
];

export const ojaObaServiceBuildings: MarketFootprint[] = [
  { x: -19, z: -20, width: 15, depth: 6 },
  { x: 19, z: -20, width: 15, depth: 6 },
];

const obstacles = [
  ...ojaObaStalls,
  ...ojaObaLandscaping,
  ...ojaObaServiceBuildings,
  { x: -21, z: 20, width: 7, depth: 2.5 },
  { x: 21, z: 20, width: 7, depth: 2.5 },
];

const clearance = 0.36;

export function isOjaObaWalkable([x, z]: WalkPoint) {
  const { width, depth, gateZ, gateWidth } = OJA_OBA_MARKET;
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(z) ||
    Math.abs(x) > width / 2 - 2 ||
    z < -depth / 2 + 2 ||
    z > depth / 2
  ) {
    return false;
  }
  if (z >= gateZ - 0.65 && Math.abs(x) > gateWidth / 2 - clearance) return false;
  return obstacles.every(
    (item) =>
      Math.abs(x - item.x) > item.width / 2 + clearance ||
      Math.abs(z - item.z) > item.depth / 2 + clearance,
  );
}

export function findOjaObaRoute(from: WalkPoint, to: WalkPoint) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.2));
  if (!isOjaObaWalkable(from) || !isOjaObaWalkable(to)) return null;
  let step = 1;
  while (step < steps) {
    const t = step / steps;
    if (!isOjaObaWalkable([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]))
      break;
    step++;
  }
  if (step === steps) return [to];
  const route = findGridWalkPath(from, to, isOjaObaWalkable, 12_500);
  return (
    route &&
    route.filter((point, index) => {
      if (index === 0) return false;
      const before = route[index - 1]!;
      const after = route[index + 1];
      return (
        !after ||
        (point[0] - before[0]) * (after[1] - point[1]) !==
          (point[1] - before[1]) * (after[0] - point[0])
      );
    })
  );
}
