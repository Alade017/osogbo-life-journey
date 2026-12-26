import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export type LibraryArea = "courtyard" | "reading hall" | "archives";
export type LibraryPosition = [number, number, number];

export const LIBRARY_FOOT_CLEARANCE = 0.025;

export const LIBRARY = {
  width: 16,
  depth: 12,
  front: 6,
  upperHeight: 3.6,
  spawn: [0, 10] as WalkPoint,
  porch: [0, 7.1] as WalkPoint,
  lobby: [0, 4.8] as WalkPoint,
  stairFoot: [6, 2.6] as WalkPoint,
  upperLanding: [3.8, -3] as WalkPoint,
};

export const libraryStairs: LibraryPosition[] = [
  [6, LIBRARY_FOOT_CLEARANCE, 1.85],
  [6, LIBRARY.upperHeight / 2 + LIBRARY_FOOT_CLEARANCE, -2.1],
  [3.8, LIBRARY.upperHeight / 2 + LIBRARY_FOOT_CLEARANCE, -2.1],
  [3.8, LIBRARY.upperHeight + LIBRARY_FOOT_CLEARANCE, -4.6],
  [LIBRARY.upperLanding[0], LIBRARY.upperHeight + LIBRARY_FOOT_CLEARANCE, LIBRARY.upperLanding[1]],
];

type Fixture = {
  id: string;
  kind: "books" | "desk" | "study" | "carrels" | "lounge";
  label: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  approach: WalkPoint;
};
export const libraryFixtures: Record<LibraryArea, readonly Fixture[]> = {
  courtyard: [],
  "reading hall": [
    {
      id: "stacks-west",
      kind: "books",
      label: "Book stacks",
      x: -5.6,
      z: -0.6,
      width: 1,
      depth: 4.2,
      approach: [-4.5, -0.5],
    },
    {
      id: "stacks-centre",
      kind: "books",
      label: "Browse books",
      x: -3.1,
      z: -0.6,
      width: 1,
      depth: 4.2,
      approach: [-2, -0.5],
    },
    {
      id: "study",
      kind: "study",
      label: "Shared study table",
      x: -3.8,
      z: 3.8,
      width: 3.6,
      depth: 2,
      approach: [-3.5, 2.4],
    },
    {
      id: "circulation",
      kind: "desk",
      label: "Circulation desk",
      x: 1.25,
      z: -1,
      width: 3.1,
      depth: 1.1,
      approach: [1, 0],
    },
    {
      id: "window",
      kind: "lounge",
      label: "Window seats",
      x: -4.8,
      z: -4.8,
      width: 4.8,
      depth: 1.2,
      approach: [-5, -3.7],
    },
  ],
  archives: [
    {
      id: "archive",
      kind: "books",
      label: "Archive shelves",
      x: -5.7,
      z: -1.1,
      width: 1,
      depth: 4.7,
      approach: [-4.5, -1],
    },
    {
      id: "research",
      kind: "carrels",
      label: "Research carrels",
      x: 0.2,
      z: -4.7,
      width: 4.8,
      depth: 1.65,
      approach: [0, -3.4],
    },
    {
      id: "quiet",
      kind: "study",
      label: "Quiet study room",
      x: -3.8,
      z: 3.2,
      width: 2.8,
      depth: 1.9,
      approach: [-4, 1.5],
    },
    {
      id: "group",
      kind: "study",
      label: "Group study room",
      x: 4.4,
      z: 3.2,
      width: 2.8,
      depth: 1.9,
      approach: [4.5, 1.5],
    },
  ],
};

export const libraryPlanters = [
  { x: -5.5, z: 9.2, width: 3.6, depth: 1.4 },
  { x: 5.5, z: 9.2, width: 3.6, depth: 1.4 },
] as const;

export const libraryStudyPartitions = [
  { x: -1.82, z: 3.5, width: 0.16, depth: 4.85 },
  { x: 6.4, z: 3.9, width: 0.16, depth: 3.9 },
] as const;

const exteriorObstacles = [
  ...libraryPlanters,
  ...libraryPlanters.map(({ x, z }) => ({ x, z: z - 1.58, width: 2.35, depth: 0.59 })),
];
const archiveObstacles = [...libraryFixtures.archives, ...libraryStudyPartitions];

export function libraryRoute(from: WalkPoint, to: WalkPoint, area: LibraryArea) {
  return findGridWalkPath(from, to, ([x, z]) => {
    if (
      area === "courtyard"
        ? Math.abs(x) > 8 || z < 6.5 || z > 11.5
        : Math.abs(x) > 7.5 || Math.abs(z) > 5.5
    ) {
      return false;
    }
    if (area === "reading hall" && x > 3 && z < 2.2) return false;
    if (area === "archives" && x > 3 && z < -3.6) return false;
    const obstacles =
      area === "courtyard"
        ? exteriorObstacles
        : area === "archives"
          ? archiveObstacles
          : libraryFixtures[area];
    return obstacles.every(
      (item) =>
        Math.abs(x - item.x) > item.width / 2 + 0.26 ||
        Math.abs(z - item.z) > item.depth / 2 + 0.26,
    );
  });
}
