import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export type ArtsArea = "courtyard" | "gallery" | "studios";
export const ARTS_FOOT_CLEARANCE = 0.025;

export const ARTS_CENTRE = {
  width: 20,
  depth: 12,
  front: 6,
  upperHeight: 3.6,
  stairFoot: [7.5, 2.5] as WalkPoint,
  upperLanding: [4.5, 2] as WalkPoint,
  spawn: [0, 11] as WalkPoint,
  porch: [0, 7] as WalkPoint,
  lobby: [0, 5] as WalkPoint,
};

export const artsStairFlights = [
  { x: 7.5, startZ: 1.92, endZ: -2, bottom: 0 },
  { x: 4.5, startZ: -2, endZ: 1.35, bottom: ARTS_CENTRE.upperHeight / 2 },
] as const;

export const artsStairOpening = { xMin: 3.65, xMax: 5.35, zMin: -2.35, zMax: 1.35 };
const [lower, upper] = artsStairFlights;
const halfHeight = ARTS_CENTRE.upperHeight / 2;
export const artsStairPath: [number, number, number][] = [
  [lower.x, ARTS_FOOT_CLEARANCE, lower.startZ],
  [lower.x, halfHeight + ARTS_FOOT_CLEARANCE, lower.endZ],
  [upper.x, halfHeight + ARTS_FOOT_CLEARANCE, upper.startZ],
  [upper.x, ARTS_CENTRE.upperHeight + ARTS_FOOT_CLEARANCE, upper.endZ],
  [
    ARTS_CENTRE.upperLanding[0],
    ARTS_CENTRE.upperHeight + ARTS_FOOT_CLEARANCE,
    ARTS_CENTRE.upperLanding[1],
  ],
];

type ArtsFixture = {
  kind:
    "stage" | "sculpture" | "reception" | "exhibit" | "workshop" | "music" | "design" | "supplies";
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
  gallery: [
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
  ],
  studios: [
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
      x: 6.5,
      z: -3.9,
      width: 4.6,
      depth: 2,
      approach: [6.5, -2],
    },
    {
      kind: "design",
      label: "Design workstations",
      x: -4.8,
      z: 3.6,
      width: 4.7,
      depth: 2,
      approach: [-5, 2],
    },
    {
      kind: "supplies",
      label: "Art supply storage",
      x: 7.5,
      z: 4.35,
      width: 2.3,
      depth: 0.9,
      approach: [7.5, 3.25],
    },
  ],
} satisfies Record<ArtsArea, ArtsFixture[]>;

export const artsPartitions = [
  { x: -8.8, z: -1.1, width: 2.4, depth: 0.16 },
  { x: -2.6, z: -1.1, width: 5.2, depth: 0.16 },
  { x: 1.825, z: -1.1, width: 3.65, depth: 0.16 },
  { x: 8.8, z: -1.1, width: 2.4, depth: 0.16 },
  { x: 0, z: -3.55, width: 0.16, depth: 4.9 },
] as const;

export const artsPlanters = [
  { x: -9.45, z: 9.8, width: 1.9, depth: 3.3 },
  { x: 9.45, z: 9.8, width: 1.9, depth: 3.3 },
] as const;

const obstacles = {
  courtyard: [...artsFixtures.courtyard, ...artsPlanters],
  gallery: artsFixtures.gallery,
  studios: [...artsFixtures.studios, ...artsPartitions],
};

export function artsRoute(from: WalkPoint, to: WalkPoint, area: ArtsArea) {
  return findGridWalkPath(from, to, ([x, z]) => {
    if (
      area !== "courtyard"
        ? Math.abs(x) > 9.5 || Math.abs(z) > 5.5
        : Math.abs(x) > 10 || z < 6.5 || z > 12.5
    )
      return false;
    if (area === "gallery" && x > 3.65 && x < 8.6 && z >= -2.65 && z <= 2.1) return false;
    const { xMin, xMax, zMin, zMax } = artsStairOpening;
    if (
      area === "studios" &&
      x >= xMin - 0.26 &&
      x <= xMax + 0.26 &&
      z >= zMin - 0.26 &&
      z <= zMax + 0.26
    )
      return false;
    return obstacles[area].every(
      (item) =>
        Math.abs(x - item.x) > item.width / 2 + 0.26 ||
        Math.abs(z - item.z) > item.depth / 2 + 0.26,
    );
  });
}
