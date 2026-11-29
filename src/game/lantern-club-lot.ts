import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export type ClubArea = "forecourt" | "club" | "mezzanine";
export const CLUB = {
  width: 21,
  depth: 16,
  front: 8,
  rise: 3.2,
  spawn: [0, 12.5] as WalkPoint,
  porch: [0, 9] as WalkPoint,
  entry: [0, 7] as WalkPoint,
  stairFoot: [-8.5, 5] as WalkPoint,
  stairTop: [-8.5, -5.5] as WalkPoint,
  dance: [0, 1] as WalkPoint,
};

export const clubStairs = { x: -8.5, from: 4.1, to: -4.8, width: 1.65, steps: 16 };
export const clubPoint = ([x, z]: WalkPoint, area: ClubArea): [number, number, number] => [
  x,
  (area === "mezzanine" ? CLUB.rise : 0) + 0.025,
  z,
];
export const clubStairPath = [
  clubPoint(CLUB.stairFoot, "club"),
  clubPoint([clubStairs.x, clubStairs.from], "club"),
  clubPoint([clubStairs.x, clubStairs.to], "mezzanine"),
  clubPoint(CLUB.stairTop, "mezzanine"),
];

export const clubFixtures = {
  club: [
    { id: "dj", label: "DJ booth", x: -1.25, z: -4.8, width: 4.8, depth: 2.3, approach: [-1, -3] },
    {
      id: "bar",
      label: "Refreshment bar",
      x: 8.1,
      z: -2.85,
      width: 2.2,
      depth: 5.6,
      approach: [6, -2.5],
    },
    {
      id: "lounge",
      label: "Main lounge",
      x: 6.7,
      z: 5.75,
      width: 4.25,
      depth: 1.9,
      approach: [6.5, 4],
    },
    {
      id: "booth",
      label: "Side booths",
      x: -5,
      z: 5.4,
      width: 3.2,
      depth: 2.05,
      approach: [-4.5, 4],
    },
  ],
  mezzanine: [
    {
      id: "back-booths",
      label: "Balcony booths",
      x: -1.95,
      z: -7.08,
      width: 10.9,
      depth: 1.5,
      approach: [-2, -5.5],
    },
    {
      id: "right-booths",
      label: "Balcony lounge",
      x: 9.65,
      z: -0.4,
      width: 1.5,
      depth: 6.2,
      approach: [8, 0],
    },
  ],
} as const satisfies Record<
  string,
  ReadonlyArray<{
    id: string;
    label: string;
    x: number;
    z: number;
    width: number;
    depth: number;
    approach: WalkPoint;
  }>
>;
export type ClubFixture = (typeof clubFixtures)[keyof typeof clubFixtures][number];

const forecourtObstacles = [-5.8, 5.8].map((x) => ({ x, z: 10.2, width: 2.6, depth: 1.3 }));
const groundObstacles = [
  ...clubFixtures.club,
  {
    x: clubStairs.x,
    z: (clubStairs.from + clubStairs.to) / 2,
    width: 2.02,
    depth: clubStairs.from - clubStairs.to,
  },
];
export function clubRoute(from: WalkPoint, to: WalkPoint, area: ClubArea) {
  return findGridWalkPath(from, to, ([x, z]) => {
    if (Math.abs(x) > 10 || (area === "forecourt" ? z < 8.5 || z > 13 : Math.abs(z) > 7.5))
      return false;
    if (area === "mezzanine" && z > -5.2 && (x < 7.35 || z > 4.5)) return false;
    const fixtures =
      area === "forecourt"
        ? forecourtObstacles
        : area === "club"
          ? groundObstacles
          : clubFixtures.mezzanine;
    return fixtures.every(
      (item) =>
        Math.abs(x - item.x) > item.width / 2 + 0.24 ||
        Math.abs(z - item.z) > item.depth / 2 + 0.24,
    );
  });
}
