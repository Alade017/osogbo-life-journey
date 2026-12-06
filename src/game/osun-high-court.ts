import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export type CourtArea = "courtyard" | "ground" | "upper";
export type CourtPassage = "entrance" | "stairs";
export type CourtPoint = [number, number, number];
export type CourtFootprint = {
  x: number;
  z: number;
  width: number;
  depth: number;
};
export type CourtFixture = {
  id: string;
  label: string;
  detail: string;
  kind: "counter" | "bench" | "notice" | "table" | "shelf" | "lounge" | "garden";
  footprint: CourtFootprint;
  approach?: WalkPoint;
};

export const court = {
  width: 25,
  depth: 14,
  upperHeight: 3.45,
  spawn: [0, 10] as WalkPoint,
  outsideDoor: [0, 1] as WalkPoint,
  insideDoor: [0, -1] as WalkPoint,
  stairFoot: [0.5, -3.5] as WalkPoint,
  stairLanding: [0.5, -11] as WalkPoint,
  stairs: { x: 0.5, z: -7.35, width: 1.8, depth: 6.4 },
  island: { x: 0, z: 6.25, width: 4.4, depth: 4.4 },
  wings: { x: 10.45, z: 1.25, width: 5, depth: 4.9 },
  archives: { x: 7.65, z: -10.3, width: 9.45, depth: 6.95 },
  chambers: { x: 7.65, z: -10.95, width: 9.45, depth: 5.6 },
  columns: [-3.7, -1.86, 1.86, 3.7].map((x) => ({ x, z: 1.4, width: 0.47, depth: 0.47 })),
};

export const courtBeds: CourtFootprint[] = [
  { x: -9.5, z: 7.6, width: 4.5, depth: 2.2 },
  { x: 9.5, z: 7.6, width: 4.5, depth: 2.2 },
  { x: -4.9, z: 1.7, width: 1.2, depth: 2.8 },
  { x: 4.9, z: 1.7, width: 1.2, depth: 2.8 },
];

// Both courtroom doors open into the central corridor.
export const courtPartitions = [-2.75, 2.75].flatMap((x) => [
  { x, z: -2.15, width: 0.23, depth: 4.3 },
  { x, z: -10.8, width: 0.23, depth: 6.4 },
]);
export const courtBar = { x: -7.63, z: -9.55, width: 9.6, depth: 0.12 };
const courtroomBack = { x: -7.63, z: -11.8, width: 9.6, depth: 4.4 };

const fixture = (
  id: string,
  label: string,
  detail: string,
  kind: CourtFixture["kind"],
  [x, z, width, depth]: [number, number, number, number],
  approach?: WalkPoint,
): CourtFixture => ({
  id,
  label,
  detail,
  kind,
  footprint: { x, z, width, depth },
  ...(approach && { approach }),
});

function courtroomSeating(appellate: boolean) {
  return [-4.2, -6.35, -8.1].flatMap((z, row) =>
    [-9.6, -5.55].map((x, side) => {
      const active = row === 1 && side === 0;
      return fixture(
        `gallery-${row}-${side}`,
        appellate ? "Upstairs courtroom gallery" : "Courtroom No. 1 gallery",
        appellate
          ? "Public seating faces the upstairs court bench."
          : "Follow the central aisle to the public benches in Courtroom No. 1.",
        "bench",
        [x, z, 2.8, 0.8],
        active ? [-7.5, -6.5] : undefined,
      );
    }),
  );
}

export const courtFixtures: Record<CourtArea, readonly CourtFixture[]> = {
  courtyard: [
    fixture(
      "forecourt",
      "Flag garden",
      "Look across the forecourt toward the courthouse portico.",
      "garden",
      [court.island.x, court.island.z, court.island.width, court.island.depth],
      [0, 9],
    ),
  ],
  ground: [
    ...courtroomSeating(false),
    fixture(
      "registry",
      "Public registry",
      "Speak to the court clerk or open the existing visitor activities.",
      "counter",
      [7.6, -6.15, 7.6, 1],
      [7.5, -5],
    ),
    fixture(
      "waiting",
      "Public waiting area",
      "The lobby seating is beside the registry queue.",
      "bench",
      [8, -1.7, 3.7, 0.9],
      [8, -3],
    ),
    fixture(
      "visitor-guide",
      "Visitor noticeboard",
      "Courtroom No. 1 is on the ground floor. The second courtroom and reading room are upstairs.",
      "notice",
      [-0.85, -2.45, 1.08, 0.25],
      [-0.75, -1.5],
    ),
  ],
  upper: [
    ...courtroomSeating(true),
    fixture(
      "law-library",
      "Law reading room",
      "Browse the display shelves and use the public reading tables.",
      "shelf",
      [10.8, -7.2, 2.1, 0.75],
      [10.5, -6],
    ),
    fixture(
      "reading-table",
      "Reading table",
      "A public study table below the law library shelves.",
      "table",
      [8.25, -5.45, 1.7, 1.3],
    ),
    fixture(
      "bar-lounge",
      "Bar lounge",
      "A meeting and waiting area beside the upstairs courtroom.",
      "lounge",
      [7.8, -2.1, 4.5, 0.98],
      [7.5, -3.5],
    ),
  ],
};

const obstacles: Record<CourtArea, CourtFootprint[]> = {
  courtyard: [
    ...courtBeds,
    ...court.columns,
    ...[-1, 1].map((side) => ({ ...court.wings, x: side * court.wings.x })),
  ],
  ground: [...courtPartitions, court.stairs, courtBar, courtroomBack, court.archives],
  upper: [...courtPartitions, court.stairs, courtBar, courtroomBack, court.chambers],
};

export function canWalkAtCourt(area: CourtArea, [x, z]: WalkPoint) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (
    area === "courtyard"
      ? Math.abs(x) > 14 || z < 0.45 || z > 11.1
      : Math.abs(x) > 12.1 || z < -13.6 || z > -0.38
  )
    return false;

  const clearance = 0.27;
  if (
    area === "courtyard" &&
    Math.hypot(x - court.island.x, z - court.island.z) < court.island.width / 2 + clearance
  )
    return false;

  return (
    obstacles[area].every(
      (item) =>
        Math.abs(x - item.x) > item.width / 2 + clearance ||
        Math.abs(z - item.z) > item.depth / 2 + clearance,
    ) &&
    courtFixtures[area].every(
      ({ kind, footprint }) =>
        kind === "garden" ||
        Math.abs(x - footprint.x) > footprint.width / 2 + clearance ||
        Math.abs(z - footprint.z) > footprint.depth / 2 + clearance,
    )
  );
}

export function courtRoute(area: CourtArea, from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (point) => canWalkAtCourt(area, point));
}

export function courtPoint(area: CourtArea, [x, z]: WalkPoint): CourtPoint {
  return [x, (area === "upper" ? court.upperHeight : 0) + 0.05, z];
}

export const courtSteps = Array.from({ length: 19 }, (_, index) => {
  const depth = court.stairs.depth / 19;
  return {
    z: court.stairs.z + court.stairs.depth / 2 - (index + 0.5) * depth,
    depth,
    height: (court.upperHeight * (index + 1)) / 19,
  };
});

const stairPath = courtSteps.map(({ z, height }): CourtPoint => [court.stairs.x, height + 0.05, z]);

export function courtTransition(area: CourtArea, passage: CourtPassage) {
  if (passage === "entrance") {
    if (area === "upper") return null;
    const entering = area === "courtyard";
    const destination = entering ? "ground" : "courtyard";
    return {
      destination,
      approach: entering ? court.outsideDoor : court.insideDoor,
      path: [courtPoint(destination, entering ? court.insideDoor : court.outsideDoor)],
    } as const;
  }
  if (area === "courtyard") return null;
  const ascending = area === "ground";
  const destination = ascending ? "upper" : "ground";
  return {
    destination,
    approach: ascending ? court.stairFoot : court.stairLanding,
    path: [
      ...(ascending ? stairPath : [...stairPath].reverse()),
      courtPoint(destination, ascending ? court.stairLanding : court.stairFoot),
    ],
  } as const;
}
