import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const FIRE_RESCUE_HQ_SLUG = "community-police";
export type FireHqArea = "forecourt" | "ground" | "upper";
export type FireHqPassage = "entrance" | "stairs";
type WorldPoint = [number, number, number];
type Footprint = { x: number; z: number; width: number; depth: number };
type Stop = {
  id: string;
  label: string;
  approach: WalkPoint;
  footprint?: Footprint;
  detail?: string;
};

export const fireHq = {
  width: 28,
  depth: 10,
  front: 0,
  upperHeight: 3.6,
  lotWidth: 33,
  lotDepth: 22,
  doorWidth: 2.6,
  doorX: 10.5,
  spawn: [7, 8.5],
  outsideDoor: [10.5, 1],
  insideDoor: [10.5, -1],
  stairFoot: [8.5, -3],
  stairLanding: [8.5, -8.5],
  stairOpening: { x: 8.5, z: -5.65, width: 2, depth: 4.7 },
  watchroom: { x: 5.3, z: -7, width: 3.5, depth: 5.4 },
  crewRoom: { x: 11.8, z: -8.5, width: 4, depth: 2.5 },
  tower: { x: 12.1, z: -6, width: 3.6, depth: 3.45 },
} as const;

export const fireHqBays = [-11.5, -7.5, -3.5, 0.5].map((x) => ({
  x,
  width: 3.55,
  z: -4.4,
  depth: 8.5,
}));

export const fireHqPlanters = [
  { x: -12, z: 7.5, width: 5.5, depth: 1.5 },
  { x: 13, z: 6.5, width: 2.3, depth: 3 },
];
export const fireHqPorchPosts = [8.9, 12.1].map((x) => ({
  x,
  z: 2.35,
  width: 0.28,
  depth: 0.28,
}));

export const fireHqStops: Record<FireHqArea, readonly Stop[]> = {
  forecourt: [
    {
      id: "bay-view",
      label: "View appliance bays",
      approach: [-6, 4.5],
      detail: "Four appliance bays open onto the forecourt. Stay behind the marked line.",
    },
  ],
  ground: [
    {
      id: "front-desk",
      label: "Front desk",
      approach: [11.5, -3],
      footprint: { x: 11.6, z: -4.4, width: 2.7, depth: 1.15 },
    },
    {
      id: "police-waiting",
      label: "Waiting seats",
      approach: [6, -2.5],
      footprint: { x: 5.5, z: -1.12, width: 3.1, depth: 0.85 },
    },
    {
      id: "report-desk",
      label: "Report desk",
      approach: [11.5, -6],
      footprint: { x: 12, z: -7.45, width: 2.2, depth: 1.15 },
    },
    {
      id: "community-board",
      label: "Community board",
      approach: [4.5, -3],
      footprint: { x: 4.6, z: -3.85, width: 1.75, depth: 0.22 },
    },
  ],
  upper: [
    {
      id: "briefing-table",
      label: "Briefing room",
      approach: [5.5, -3],
      footprint: { x: 5.9, z: -4.75, width: 1.78, depth: 2.05 },
      detail: "A briefing room for safety talks and crew training.",
    },
    {
      id: "tower-landing",
      label: "Training tower landing",
      approach: [12.5, -5.5],
      detail: "Look out over the station from the training tower landing.",
    },
  ],
};

export const fireHqSteps = Array.from({ length: 18 }, (_, index) => {
  const run = fireHq.stairOpening.depth / 18;
  return {
    z: -3.3 - (index + 0.5) * run,
    height: ((index + 1) * fireHq.upperHeight) / 18,
    depth: run,
  };
});

export function fireHqWorldPoint(area: FireHqArea, [x, z]: WalkPoint): WorldPoint {
  return [x, (area === "upper" ? fireHq.upperHeight : 0) + 0.05, z];
}

const stairPath: WorldPoint[] = fireHqSteps.map(({ z, height }) => [
  fireHq.stairFoot[0],
  height + 0.05,
  z,
]);

export function fireHqTransition(area: FireHqArea, passage: FireHqPassage) {
  if (passage === "entrance") {
    if (area === "upper") return null;
    const destination = area === "forecourt" ? "ground" : "forecourt";
    const approach = area === "forecourt" ? fireHq.outsideDoor : fireHq.insideDoor;
    const arrival = destination === "ground" ? fireHq.insideDoor : fireHq.outsideDoor;
    return { destination, approach, path: [fireHqWorldPoint(destination, arrival)] } as const;
  }
  if (area === "forecourt") return null;
  const destination = area === "ground" ? "upper" : "ground";
  const approach = area === "ground" ? fireHq.stairFoot : fireHq.stairLanding;
  const arrival = destination === "upper" ? fireHq.stairLanding : fireHq.stairFoot;
  return {
    destination,
    approach,
    path: [
      ...(area === "ground" ? stairPath : [...stairPath].reverse()),
      fireHqWorldPoint(destination, arrival),
    ],
  } as const;
}

const fixtures = (area: FireHqArea) =>
  fireHqStops[area].flatMap((stop) => (stop.footprint ? [stop.footprint] : []));
const obstacles: Record<FireHqArea, Footprint[]> = {
  forecourt: [...fireHqPlanters, ...fireHqPorchPosts],
  ground: [fireHq.watchroom, fireHq.stairOpening, ...fixtures("ground")],
  upper: [fireHq.crewRoom, fireHq.stairOpening, ...fixtures("upper")],
};

export function canWalkAtFireHq(area: FireHqArea, [x, z]: WalkPoint) {
  const inside = area !== "forecourt";
  if (
    inside
      ? x < 3.7 || x > 13.65 || z < -9.65 || z > -0.4
      : Math.abs(x) > 15.8 || z < 0.4 || z > 10.45
  )
    return false;
  // The ends of the watchroom and its adjoining partition leave only the public reception open.
  const clearance = 0.27;
  return obstacles[area].every(
    (obstacle) =>
      Math.abs(x - obstacle.x) > obstacle.width / 2 + clearance ||
      Math.abs(z - obstacle.z) > obstacle.depth / 2 + clearance,
  );
}

export function fireHqRoute(area: FireHqArea, from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (point) => canWalkAtFireHq(area, point));
}
