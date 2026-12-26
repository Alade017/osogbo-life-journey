import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const POST_OFFICE = {
  width: 16,
  depth: 11,
  front: 5.5,
  spawn: [0, 10.5] as WalkPoint,
  porch: [0, 6.5] as WalkPoint,
  lobby: [0, 4.5] as WalkPoint,
};

export const postalFixtures = {
  courtyard: [
    {
      id: "mail",
      label: "Mail drop",
      x: -4,
      z: 7.25,
      width: 0.9,
      depth: 0.76,
      approach: [-4, 8.5],
    },
    {
      id: "bench",
      label: "Forecourt bench",
      x: 5.1,
      z: 7.3,
      width: 2.4,
      depth: 0.78,
      approach: [5, 8.5],
    },
  ],
  lobby: [
    {
      id: "counter",
      label: "Postal counter",
      x: -4.1,
      z: -2.1,
      width: 5.4,
      depth: 1.04,
      approach: [-4, -0.75],
    },
    {
      id: "parcels",
      label: "Parcel collection",
      x: 4.1,
      z: -2.1,
      width: 5.4,
      depth: 1.04,
      approach: [4, -0.75],
    },
    {
      id: "boxes",
      label: "PO boxes",
      x: -6.8,
      z: 2.25,
      width: 0.55,
      depth: 3.45,
      approach: [-5.5, 2],
    },
    {
      id: "packing",
      label: "Packing station",
      x: -2.35,
      z: 2.8,
      width: 2.6,
      depth: 1,
      approach: [-2.5, 1.5],
    },
    {
      id: "waiting",
      label: "Waiting seats",
      x: 5.85,
      z: 2.9,
      width: 3.15,
      depth: 0.85,
      approach: [5.5, 1.75],
    },
  ],
} as const;

export type PostalFixture = (typeof postalFixtures)[keyof typeof postalFixtures][number];

export const postalPlanters = [
  { x: -7.1, z: 8.9, width: 1.7, depth: 3.12 },
  { x: 7.1, z: 9.5, width: 1.7, depth: 2.68 },
] as const;

export const postalQueue = [-2.8, 2.8].map((x) => ({ x, z: 0.15, width: 0.16, depth: 1.5 }));
const outsideObstacles = [...postalFixtures.courtyard, ...postalPlanters];
const lobbyObstacles = [...postalFixtures.lobby, ...postalQueue];

export function postalRoute(from: WalkPoint, to: WalkPoint, inside: boolean) {
  return findGridWalkPath(from, to, ([x, z]) => {
    if (inside ? Math.abs(x) > 7.5 || z < -1.5 || z > 5 : Math.abs(x) > 7.9 || z < 6 || z > 11.5)
      return false;
    return (inside ? lobbyObstacles : outsideObstacles).every(
      (item) =>
        Math.abs(x - item.x) > item.width / 2 + 0.27 ||
        Math.abs(z - item.z) > item.depth / 2 + 0.27,
    );
  });
}
