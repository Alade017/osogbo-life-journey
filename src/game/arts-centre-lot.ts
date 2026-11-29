import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const ARTS_CENTRE = {
  width: 20,
  depth: 12,
  front: 6,
  spawn: [0, 11] as WalkPoint,
  porch: [0, 7] as WalkPoint,
  lobby: [0, 5] as WalkPoint,
};

type ArtsFixture = {
  kind: "stage" | "sculpture" | "reception" | "exhibit" | "workshop" | "music";
  label: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  approach: WalkPoint;
};

export const artsFixtures = {
  courtyard: [
    {
      kind: "stage",
      label: "Performance stage",
      x: -6,
      z: 9,
      width: 5.2,
      depth: 3,
      approach: [-6, 11.5],
    },
    {
      kind: "sculpture",
      label: "Outdoor exhibition",
      x: 5.5,
      z: 9.5,
      width: 3.5,
      depth: 1.5,
      approach: [5.5, 11],
    },
  ],
  interior: [
    {
      kind: "reception",
      label: "Reception desk",
      x: 5.7,
      z: 3.9,
      width: 3.8,
      depth: 1.2,
      approach: [5.5, 2.5],
    },
    {
      kind: "exhibit",
      label: "Gallery displays",
      x: -5.8,
      z: 3,
      width: 4.6,
      depth: 1.2,
      approach: [-5.5, 4.5],
    },
    {
      kind: "workshop",
      label: "Art workshop",
      x: -5.5,
      z: -3.8,
      width: 4.7,
      depth: 2,
      approach: [-5.5, -2],
    },
    {
      kind: "music",
      label: "Music studio",
      x: 5.4,
      z: -3.9,
      width: 4.6,
      depth: 2,
      approach: [5.5, -2],
    },
  ],
} satisfies Record<string, ArtsFixture[]>;

export const artsPartitions = [
  { x: -8.8, z: -1.1, width: 2.4, depth: 0.16 },
  { x: -2.6, z: -1.1, width: 5.2, depth: 0.16 },
  { x: 2.6, z: -1.1, width: 5.2, depth: 0.16 },
  { x: 8.8, z: -1.1, width: 2.4, depth: 0.16 },
  { x: 0, z: -3.55, width: 0.16, depth: 4.9 },
] as const;

export const artsPlanters = [
  { x: -9.45, z: 9.8, width: 1.9, depth: 3.3 },
  { x: 9.45, z: 9.8, width: 1.9, depth: 3.3 },
] as const;

const obstacles = {
  courtyard: [...artsFixtures.courtyard, ...artsPlanters],
  interior: [...artsFixtures.interior, ...artsPartitions],
};

export function artsRoute(from: WalkPoint, to: WalkPoint, inside: boolean) {
  return findGridWalkPath(from, to, ([x, z]) => {
    if (inside ? Math.abs(x) > 9.5 || Math.abs(z) > 5.5 : Math.abs(x) > 10 || z < 6.5 || z > 12.5)
      return false;
    return obstacles[inside ? "interior" : "courtyard"].every(
      (item) =>
        Math.abs(x - item.x) > item.width / 2 + 0.26 ||
        Math.abs(z - item.z) > item.depth / 2 + 0.26,
    );
  });
}
