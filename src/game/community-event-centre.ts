import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const COMMUNITY_EVENT_CENTRE_SLUG = "central-church";
export type CentreArea = "plaza" | "hall" | "upper";
export type CentrePassage = "entrance" | "stairs";
export type CentrePoint = [number, number, number];
type Footprint = { x: number; z: number; width: number; depth: number };

export const centre = {
  hallWidth: 34,
  hallDepth: 17,
  plazaWidth: 39,
  plazaDepth: 10,
  upperHeight: 4.4,
  doorWidth: 3.2,
  spawn: [0, 8.5] as WalkPoint,
  outsideDoor: [0, 1] as WalkPoint,
  insideDoor: [0, -1] as WalkPoint,
  stairFoot: [-1.5, -5] as WalkPoint,
  stairLanding: [-1.5, -14] as WalkPoint,
  stairs: { x: -1.5, z: -9.7, width: 2, depth: 7.7 },
  stage: { x: -11, z: -13.88, width: 9.6, depth: 5.42 },
  desk: { x: -3.2, z: -2.65, width: 1.83, depth: 1.05 },
  board: { x: 5.45, z: 4.1, width: 1.5, depth: 0.42 },
  pool: { x: 13.78, z: 5.3, width: 7.65, depth: 1.75 },
  danceFloor: { x: 9.55, z: -8.55, width: 6.1, depth: 6.05 },
  upperBounds: { left: -5.1, right: 16.75, back: -15.7, front: 2.5 },
};

export const centrePerformanceSeats = [-5.9, -8.08].map((z) => ({
  x: -12.45,
  z,
  width: 5.27,
  depth: 0.92,
}));
export const centreBanquetTables = [
  ...[-5.1, -9.13, -13.3].map((z) => ({ x: 14.32, z })),
  ...[-6.9, -10.7, -14.5].map((z) => ({ x: 4.55, z })),
  { x: 9.5, z: -14.55 },
  { x: 9.55, z: -3.75 },
].map((table) => ({ ...table, width: 2.85, depth: 2.85 }));
export const centreLoungeSeats = [
  { x: 3.55, z: -12.5, width: 4.45, depth: 2.03 },
  { x: 11.9, z: -12.5, width: 4.45, depth: 2.03 },
];
export const centreTerraceSeats = [
  { x: 4.55, z: 0.46, width: 3.55, depth: 2.28 },
  { x: 12.1, z: 0.46, width: 3.55, depth: 2.28 },
];
export const centreUpperPlanters = [
  { x: -3.65, z: 0.63, width: 1.05, depth: 1 },
  { x: 15.63, z: 0.63, width: 1.05, depth: 1 },
  { x: 15.65, z: -12.6, width: 1.1, depth: 1.1 },
];
export const centrePlanters = [
  { x: -12.8, z: 4.9, width: 5.15, depth: 2.4 },
  { x: -7.0, z: 7.4, width: 3.0, depth: 1.6 },
  { x: 7.7, z: 7.25, width: 3.25, depth: 1.6 },
  { x: 16.2, z: 2, width: 3.35, depth: 1.25 },
];
export const centrePlazaBenches = [
  { x: -8.4, z: 3.1, width: 2.55, depth: 0.75 },
  { x: 10.65, z: 7.55, width: 2.55, depth: 0.75 },
];
export const centreCanopyPosts = [-2.9, 2.9].map((x) => ({
  x,
  z: 2.3,
  width: 0.24,
  depth: 0.24,
}));

// Door-sized openings in the ground-level partitions keep all three public spaces connected.
export const centreDividers = [-5.2, 2.18].flatMap((x) => [
  { x, z: -11.02, width: 0.22, depth: 11.88 },
  { x, z: -0.73, width: 0.22, depth: 1.46 },
]);

export const centreUpperGlazing = [
  { x: 0.85, z: -1.76, width: 11.9, depth: 0.19 },
  { x: 13.48, z: -1.76, width: 6.55, depth: 0.19 },
];

type CentreStop = { id: string; label: string; detail: string; point: WalkPoint };
export const centreStops: Record<CentreArea, readonly CentreStop[]> = {
  plaza: [
    {
      id: "noticeboard",
      label: "Noticeboard",
      detail: "Follow the glass canopy to the main entrance.",
      point: [5.5, 5.25],
    },
    {
      id: "plaza-seating",
      label: "Plaza benches",
      detail: "A meeting point outside the centre.",
      point: [-8.5, 4],
    },
  ],
  hall: [
    {
      id: "check-in",
      label: "Check-in desk",
      detail: "Check the venue’s available activities and services.",
      point: [-1.5, -2.5],
    },
    {
      id: "seating",
      label: "Performance seating",
      detail: "Take in the stage from the performance-room aisle.",
      point: [-8.45, -7],
    },
    {
      id: "stage-view",
      label: "Stage viewing area",
      detail: "View the stage from the public aisle.",
      point: [-10.5, -10.45],
    },
    {
      id: "banquet",
      label: "Banquet seating",
      detail: "Round dining tables encircle the dance floor.",
      point: [12.2, -5],
    },
    {
      id: "dance-floor",
      label: "Dance floor",
      detail: "The open floor at the heart of the banquet room.",
      point: [9.5, -8.5],
    },
  ],
  upper: [
    {
      id: "lounge",
      label: "Upper lounge",
      detail: "An indoor lounge overlooking the banquet wing.",
      point: [3.5, -10.5],
    },
    {
      id: "terrace",
      label: "Terrace",
      detail: "The open terrace overlooks the arrival plaza.",
      point: [8.5, 1.5],
    },
  ],
};

const obstacles: Record<CentreArea, readonly Footprint[]> = {
  plaza: [
    ...centrePlanters,
    ...centrePlazaBenches,
    ...centreCanopyPosts,
    centre.board,
    centre.pool,
  ],
  hall: [
    ...centrePerformanceSeats,
    ...centreBanquetTables,
    ...centreDividers,
    centre.desk,
    centre.stage,
    centre.stairs,
  ],
  upper: [
    ...centreLoungeSeats,
    ...centreTerraceSeats,
    ...centreUpperGlazing,
    ...centreUpperPlanters,
    centre.stairs,
  ],
};

export function canWalkInEventCentre(area: CentreArea, [x, z]: WalkPoint) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  const upper = centre.upperBounds;
  if (
    area === "plaza"
      ? Math.abs(x) > centre.plazaWidth / 2 - 0.45 || z < 0.45 || z > centre.plazaDepth - 0.45
      : area === "hall"
        ? Math.abs(x) > centre.hallWidth / 2 - 0.42 ||
          z < -16.52 ||
          z > -0.45 ||
          (x < -5.18 && z < -10.77)
        : x < upper.left + 0.38 ||
          x > upper.right - 0.38 ||
          z < upper.back + 0.38 ||
          z > upper.front - 0.38
  )
    return false;
  return obstacles[area].every(
    ({ x: ox, z: oz, width, depth }) =>
      Math.abs(x - ox) > width / 2 + 0.27 || Math.abs(z - oz) > depth / 2 + 0.27,
  );
}

export function centreRoute(area: CentreArea, from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (point) => canWalkInEventCentre(area, point));
}

export function centrePoint([x, z]: WalkPoint, area: CentreArea): CentrePoint {
  return [x, (area === "upper" ? centre.upperHeight : 0) + 0.055, z];
}

export const centreSteps = Array.from({ length: 23 }, (_, index) => {
  const depth = centre.stairs.depth / 23;
  return {
    z: centre.stairs.z + centre.stairs.depth / 2 - (index + 0.5) * depth,
    depth,
    height: ((index + 1) * centre.upperHeight) / 23,
  };
});

const stepPath = centreSteps.map(({ z, height }): CentrePoint => [
  centre.stairs.x,
  height + 0.055,
  z,
]);

export function centreTransition(area: CentreArea, passage: CentrePassage) {
  if (passage === "entrance") {
    if (area === "upper") return null;
    const entering = area === "plaza";
    const destination = entering ? "hall" : "plaza";
    const approach = entering ? centre.outsideDoor : centre.insideDoor;
    return {
      destination,
      approach,
      path: [centrePoint(entering ? centre.insideDoor : centre.outsideDoor, destination)],
    } as const;
  }
  if (area === "plaza") return null;
  const ascending = area === "hall";
  const destination = ascending ? "upper" : "hall";
  return {
    destination,
    approach: ascending ? centre.stairFoot : centre.stairLanding,
    path: [
      ...(ascending ? stepPath : [...stepPath].reverse()),
      centrePoint(ascending ? centre.stairLanding : centre.stairFoot, destination),
    ],
  } as const;
}
