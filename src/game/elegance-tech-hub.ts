import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const eleganceTechHub = {
  // The stored location/landmark key is shared by travel, jobs and existing visits.
  slug: "elegance-tech-hub",
  name: "Elegance Tech Hub",
  description: "A computer showroom and repair desk below a coworking and training hub.",
  tagline: "Computing showroom, technical support and coworking",
  width: 26,
  depth: 20,
  floorRise: 4.35,
  lot: { left: -17, right: 20, back: -12, front: 21 },
  spawn: [0, 19] as WalkPoint,
  parking: [-7.5, -3.5, 0.5, 4.5].map((z) => ({ x: 16.45, z, width: 4.8, depth: 2.1 })),
  stairs: { width: 3, bottom: 3.5, top: -4.5, steps: 24 },
} as const;

export type HubArea = "forecourt" | "showroom" | "workplace";
export type HubFixture = { x: number; z: number; width: number; depth: number };

export const hubPassages = {
  entrance: {
    from: "forecourt",
    to: "showroom",
    approaches: [
      [0, 12],
      [0, 8.5],
    ],
    labels: ["Enter showroom", "Exit to forecourt"],
  },
  stairs: {
    from: "showroom",
    to: "workplace",
    approaches: [
      [0, 4.5],
      [0, -5.5],
    ],
    labels: ["Go upstairs", "Go downstairs"],
  },
} as const satisfies Record<
  string,
  {
    from: HubArea;
    to: HubArea;
    approaches: readonly [WalkPoint, WalkPoint];
    labels: readonly [string, string];
  }
>;

export type HubPassage = keyof typeof hubPassages;
export type HubStationKind =
  | "counter"
  | "laptops"
  | "desktops"
  | "shelf"
  | "repair"
  | "training"
  | "screen"
  | "lounge"
  | "kitchen";

type HubStation = HubFixture & {
  id: string;
  label: string;
  kind: HubStationKind;
  approach: WalkPoint;
  detail: string;
  service?: "jobs" | "courses";
};

export const hubStations: Record<HubArea, readonly HubStation[]> = {
  forecourt: [],
  showroom: [
    {
      id: "reception",
      label: "Reception desk",
      kind: "counter",
      x: 6.4,
      z: 7.1,
      width: 4.1,
      depth: 1.6,
      approach: [6.5, 5.5],
      detail: "Ask about opportunities at the Tech Hub.",
      service: "jobs",
    },
    {
      id: "laptops",
      label: "Laptop showroom",
      kind: "laptops",
      x: -6,
      z: 3,
      width: 4.8,
      depth: 1.7,
      approach: [-6, 5],
      detail: "Compare laptop displays from the central aisle.",
    },
    {
      id: "desktops",
      label: "Desktop showroom",
      kind: "desktops",
      x: 6.1,
      z: 1.65,
      width: 4.8,
      depth: 2.1,
      approach: [6, 3.5],
      detail: "See desktop workstations and monitors.",
    },
    {
      id: "laptops-extra",
      label: "Laptop comparison table",
      kind: "laptops",
      x: -6,
      z: -1.5,
      width: 4.8,
      depth: 1.7,
      approach: [-6, 0.5],
      detail: "Browse the second row of laptops.",
    },
    {
      id: "desktops-extra",
      label: "Desktop demo table",
      kind: "desktops",
      x: 6.1,
      z: -2.6,
      width: 4.8,
      depth: 2.1,
      approach: [6, -0.5],
      detail: "Inspect the demo desktops.",
    },
    {
      id: "checkout",
      label: "Checkout",
      kind: "counter",
      x: 7.4,
      z: -5.65,
      width: 4.2,
      depth: 1.6,
      approach: [7.5, -4.25],
      detail: "The checkout counter is beside the repair area.",
    },
    {
      id: "equipment",
      label: "Equipment shelf",
      kind: "shelf",
      x: -7,
      z: -8.7,
      width: 8,
      depth: 1.15,
      approach: [-7, -7],
      detail: "Computer cases, boxed peripherals and spare components.",
    },
    {
      id: "repair",
      label: "Repair bench",
      kind: "repair",
      x: 8.4,
      z: -8.4,
      width: 5.6,
      depth: 1.5,
      approach: [4.25, -8.5],
      detail: "The support bench has tools, spare parts and a diagnostic workstation.",
    },
  ],
  workplace: [
    {
      id: "worktable",
      label: "Coworking desks",
      kind: "desktops",
      x: -7,
      z: 3.5,
      width: 5.6,
      depth: 3,
      approach: [-7, 6],
      detail: "Shared workstations for the Tech Hub’s current jobs.",
      service: "jobs",
    },
    {
      id: "training",
      label: "Training table",
      kind: "training",
      x: -7.4,
      z: -1.7,
      width: 4.9,
      depth: 2.75,
      approach: [-7.5, 0.5],
      detail: "Open Courses for the existing training and enrolment options.",
      service: "courses",
    },
    {
      id: "screen",
      label: "Presentation screen",
      kind: "screen",
      x: -8.3,
      z: -5.8,
      width: 5.8,
      depth: 0.4,
      approach: [-8, -4.5],
      detail: "A whiteboard and presentation wall for training.",
      service: "courses",
    },
    {
      id: "meeting",
      label: "Glass meeting room",
      kind: "training",
      x: -8,
      z: -8.15,
      width: 4.7,
      depth: 1.6,
      approach: [-4.75, -8],
      detail: "A quiet room for team discussions.",
    },
    {
      id: "lounge",
      label: "Coffee lounge",
      kind: "lounge",
      x: 7.7,
      z: 5.3,
      width: 6.2,
      depth: 3.1,
      approach: [8, 3],
      detail: "Lounge seating and coffee tables beside the terrace.",
    },
    {
      id: "kitchen",
      label: "Kitchenette",
      kind: "kitchen",
      x: 10.6,
      z: -4.9,
      width: 3.35,
      depth: 1.3,
      approach: [10.5, -3.5],
      detail: "The coffee and kitchen counter serves the upstairs lounge.",
    },
  ],
};

export const hubUpperPartitions = [
  { x: -8.85, z: -6.1, width: 8.3, depth: 0.16, glass: true },
  { x: -2.9, z: -8.2, width: 0.16, depth: 3.6, glass: true },
  { x: 4.25, z: -6.1, width: 2.1, depth: 0.18, glass: false },
  { x: 10.25, z: -6.1, width: 5.5, depth: 0.18, glass: false },
  { x: 3.2, z: -8.15, width: 0.16, depth: 3.7, glass: false },
  { x: 7.75, z: -8.15, width: 0.16, depth: 3.7, glass: false },
] as const;

export const hubRestroom = [6.5, -7.5] as WalkPoint;
export const hubAtrium = { x: 0, z: -0.5, width: 5.2, depth: 8 };
const clearance = 0.32;

const stairFootprint: HubFixture = {
  x: 0,
  z: -0.5,
  width: hubAtrium.width,
  depth: hubAtrium.depth,
};
const blockers: Record<HubArea, readonly HubFixture[]> = {
  forecourt: eleganceTechHub.parking,
  showroom: [...hubStations.showroom, stairFootprint],
  workplace: [...hubStations.workplace, ...hubUpperPartitions, hubAtrium],
};

export function canWalkInHub(area: HubArea, [x, z]: WalkPoint) {
  const { width, depth, lot } = eleganceTechHub;
  if (area === "forecourt") {
    const yard =
      x > lot.left + clearance &&
      x < lot.right - clearance &&
      z > lot.back + clearance &&
      z < lot.front;
    const building = Math.abs(x) < width / 2 + clearance && Math.abs(z) < depth / 2 + clearance;
    if (!yard || building) return false;
  } else if (Math.abs(x) > width / 2 - 0.5 || Math.abs(z) > depth / 2 - 0.5) {
    return false;
  }
  return blockers[area].every(
    (o) =>
      Math.abs(x - o.x) > o.width / 2 + clearance || Math.abs(z - o.z) > o.depth / 2 + clearance,
  );
}

export function routeInHub(area: HubArea, from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (point) => canWalkInHub(area, point));
}

export function hubWorldPoint(area: HubArea, [x, z]: WalkPoint): [number, number, number] {
  return [x, (area === "workplace" ? eleganceTechHub.floorRise : 0) + 0.06, z];
}
