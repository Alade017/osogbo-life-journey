import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export type ClinicObstacle = { x: number; z: number; width: number; depth: number };

export const VET_LOT = {
  west: -17,
  east: 23,
  rear: -11,
  front: 16,
  width: 22,
  depth: 14,
  spawn: [0, 13] as WalkPoint,
  petRun: { west: 12.5, east: 21, rear: -7.5, front: 5, gateX: 16.5 },
};

export const clinicRoomDoors = [
  { id: "entry", x: 0, z: 7, width: 2.65, arrival: [0, 5.6], outside: [0, 8.6] },
  { id: "checkup-one", x: -7.5, z: -1.5, width: 1.9, arrival: [-7.5, -3.1] },
  { id: "checkup-two", x: -0.5, z: -1.5, width: 1.9, arrival: [-0.5, -3.1] },
  { id: "grooming", x: 7, z: -1.5, width: 1.9, arrival: [7, -3.3] },
] as const satisfies ReadonlyArray<{
  id: string;
  x: number;
  z: number;
  width: number;
  arrival: WalkPoint;
  outside?: WalkPoint;
}>;

export type ClinicDoor = (typeof clinicRoomDoors)[number];

const clinicEntry = clinicRoomDoors[0];
const wallDepth = 0.2;

function wall(x1: number, x2: number, z: number): ClinicObstacle {
  return { x: (x1 + x2) / 2, z, width: x2 - x1, depth: wallDepth };
}

export const clinicOuterWalls = [
  wall(-11, 11, -7),
  { x: -11, z: 0, width: wallDepth, depth: 14 },
  { x: 11, z: 0, width: wallDepth, depth: 14 },
  wall(-11, -clinicEntry.width / 2, 7),
  wall(clinicEntry.width / 2, 11, 7),
];

const roomDoors = clinicRoomDoors.slice(1);
export const clinicPartitions = [
  ...Array.from({ length: roomDoors.length + 1 }, (_, index) => {
    const before = roomDoors[index - 1];
    const after = roomDoors[index];
    return wall(
      before ? before.x + before.width / 2 : -11,
      after ? after.x - after.width / 2 : 11,
      -1.5,
    );
  }),
  ...[-4, 3].map((x) => ({ x, z: -4.25, width: wallDepth, depth: 5.5 })),
];

const { west, east, rear, front, gateX } = VET_LOT.petRun;
export const petRunFence = [
  wall(west, east, rear),
  wall(west, gateX - 1.4, front),
  wall(gateX + 1.4, east, front),
  ...[west, east].map((x) => ({ x, z: (front + rear) / 2, width: wallDepth, depth: front - rear })),
];

export const clinicPlanters = [
  { x: -8.5, z: 11.9, width: 3.6, depth: 2.45 },
  { x: 7.5, z: 11.9, width: 3.8, depth: 2.45 },
  { x: -12.5, z: 8.9, width: 2, depth: 3 },
  { x: 10.7, z: 9.4, width: 2.2, depth: 2.45 },
];

export const clinicCourtyardBenches = [
  { x: -6.5, z: 9.2, width: 3, depth: 0.8 },
  { x: 5.9, z: 9.2, width: 3, depth: 0.8 },
];

export const clinicParking = [-13.5, -9.5, -5.5].map((x) => ({
  x,
  z: -9.3,
  width: 3.1,
  depth: 2.6,
}));

export const clinicFixtures = {
  reception: { x: 2.9, z: 2.45, width: 4.2, depth: 1.12 },
  waiting: { x: 8.2, z: 5.7, width: 4.1, depth: 0.85 },
  shelves: [
    { x: -9.7, z: 3.4, width: 1.25, depth: 4.8 },
    { x: -6.55, z: 3.5, width: 1.15, depth: 3.2 },
    { x: -4.35, z: 3.5, width: 1.05, depth: 3.2 },
  ],
  examTables: [
    { x: -7.65, z: -4.8, width: 2.4, depth: 1.24 },
    { x: -0.5, z: -4.8, width: 2.4, depth: 1.24 },
  ],
  examCabinets: [
    { x: -7.5, z: -6.45, width: 4.2, depth: 0.72 },
    { x: -0.5, z: -6.45, width: 4.2, depth: 0.72 },
  ],
  groomingBath: { x: 8.65, z: -5.95, width: 3.35, depth: 1.65 },
  groomingTable: { x: 5.2, z: -4.9, width: 1.85, depth: 1.22 },
  ramp: { x: 17.4, z: -4.6, width: 4.1, depth: 1.55 },
  tunnel: { x: 18.2, z: -0.75, width: 2.95, depth: 1.25 },
};

export const clinicStops = [
  { id: "reception", label: "Reception", point: [2.9, 4.15] },
  { id: "waiting", label: "Waiting area", point: [8, 4.5] },
  { id: "supplies", label: "Pet supplies", point: [-8, 3] },
  { id: "checkup-one", label: "Checkup room 1", point: clinicRoomDoors[1].arrival },
  { id: "checkup-two", label: "Checkup room 2", point: clinicRoomDoors[2].arrival },
  { id: "grooming", label: "Grooming bay", point: clinicRoomDoors[3].arrival },
  { id: "run", label: "Pet run", point: [16.5, 2.5] },
] as const satisfies ReadonlyArray<{ id: string; label: string; point: WalkPoint }>;

export type ClinicStop = (typeof clinicStops)[number]["id"];

const obstacles = [
  ...clinicOuterWalls,
  ...clinicPartitions,
  ...petRunFence,
  ...clinicPlanters,
  ...clinicCourtyardBenches,
  ...clinicParking,
  ...Object.values(clinicFixtures).flat(),
];

export function isInsideVetClinic([x, z]: WalkPoint) {
  return Math.abs(x) < VET_LOT.width / 2 && Math.abs(z) < VET_LOT.depth / 2;
}

export function isInPetRun([x, z]: WalkPoint) {
  return x > west && x < east && z > rear && z < front;
}

export function isVetClinicWalkable([x, z]: WalkPoint) {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(z) ||
    x < VET_LOT.west + 0.5 ||
    x > VET_LOT.east - 0.5 ||
    z < VET_LOT.rear + 0.5 ||
    z > VET_LOT.front - 0.5
  )
    return false;
  return obstacles.every(
    ({ x: ox, z: oz, width, depth }) =>
      Math.abs(x - ox) > width / 2 + 0.3 || Math.abs(z - oz) > depth / 2 + 0.3,
  );
}

export function vetClinicRoute(from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, isVetClinicWalkable, 4800);
}
