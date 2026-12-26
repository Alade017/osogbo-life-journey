import type { WalkPoint } from "./grid-walk-path";

export type DepotArea = "compound" | "showroom";
export type DepotPoint = [number, number, number];
export type DepotFixture = { x: number; z: number; width: number; depth: number };

export const wholesaleDepot = {
  width: 26,
  depth: 18,
  height: 5.8,
  lot: { x: 3.5, z: -3, width: 45, depth: 32 },
  spawn: [0, 11] as WalkPoint,
  doors: {
    entrance: { compound: [0, 1], showroom: [0, -1] },
    dispatch: { compound: [14, -9.5], showroom: [12, -9.5] },
  } satisfies Record<string, Record<DepotArea, WalkPoint>>,
  parking: [-14.5, -11.5, -8.5, 8.5, 11.5, 14.5].map((x, index) => ({
    x,
    z: 8.75,
    width: 1.9,
    depth: 3.7,
    occupied: index !== 2 && index !== 4,
  })),
  trucks: [-14, -5].map((z) => ({ x: 20.5, z, width: 8.4, depth: 2.7 })),
  dockPosts: [-16.9, -10.9, -1.99].map((z) => ({ x: 21.72, z, width: 0.2, depth: 0.2 })),
  pallets: [-16.5, -12, -7.1, -2.8].map((z) => ({ x: 15, z, width: 1.6, depth: 1.2 })),
  planters: [-8.2, 8.2].map((x) => ({ x, z: 0.85, width: 9.4, depth: 1.1 })),
};

export type DepotDoor = keyof typeof wholesaleDepot.doors;
export type DepotStops = Record<
  DepotArea,
  readonly { id: string; label: string; point: WalkPoint; detail: string }[]
>;

export const compoundObstacles: DepotFixture[] = [
  ...wholesaleDepot.parking.filter(({ occupied }) => occupied),
  ...wholesaleDepot.trucks,
  ...wholesaleDepot.dockPosts,
  ...wholesaleDepot.pallets,
  ...wholesaleDepot.planters,
  { x: -4.35, z: 11.6, width: 2.7, depth: 2.8 },
  { x: 2.89, z: 12.7, width: 0.12, depth: 5.2 },
];

export function canWalkInDepot(
  area: DepotArea,
  [x, z]: WalkPoint,
  fixtures: readonly DepotFixture[],
) {
  if (area === "showroom" && (Math.abs(x) > 12.5 || z < -17.5 || z > -0.5)) return false;
  if (area === "compound") {
    const withinFence = x >= -18.5 && x <= 25.5 && z >= -18.5 && z <= 12.5;
    if (!withinFence || (Math.abs(x) < 13.5 && z < 0.5)) return false;
  }
  return !fixtures.some(
    ({ x: ox, z: oz, width, depth }) =>
      Math.abs(x - ox) < width / 2 + 0.32 && Math.abs(z - oz) < depth / 2 + 0.32,
  );
}
