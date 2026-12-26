import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";
import type { RoomPoint } from "./house-navigation";

export type HospitalFloor = 0 | 1 | 2;
export type HospitalArea = "grounds" | HospitalFloor;
export type HospitalRect = { x: number; z: number; w: number; d: number };
export type HospitalRoom = {
  id: string;
  label: string;
  rect: HospitalRect;
  doorX: number;
  point: WalkPoint;
  use: "reception" | "waiting" | "beds" | "theatre" | "consultation" | "diagnostics";
};

export const hospital = {
  width: 34,
  depth: 22,
  rise: 4.2,
  spawn: [0, 19] as WalkPoint,
  porch: [0, 12] as WalkPoint,
  lobby: [0, 9.5] as WalkPoint,
  ambulanceStop: [-13, 12.6] as WalkPoint,
  stairX: -3.5,
  upperStairX: -0.9,
  stairBottom: -2.5,
  stairTop: -9,
  lowerApproach: [-3.5, -1.5] as WalkPoint,
  upperApproach: [-0.9, -10] as WalkPoint,
  topApproach: [-0.9, -1.5] as WalkPoint,
  liftApproach: [2.5, -4.5] as WalkPoint,
  liftCabin: [2.5, -7] as WalkPoint,
};

export const hospitalRooms: Record<HospitalFloor, readonly HospitalRoom[]> = {
  0: [
    {
      id: "waiting",
      label: "Waiting room",
      rect: { x: -11.5, z: 6.35, w: 11, d: 9.3 },
      doorX: -11,
      point: [-11, 6],
      use: "waiting",
    },
    {
      id: "reception",
      label: "Reception",
      rect: { x: 0, z: 6.35, w: 10, d: 9.3 },
      doorX: 0,
      point: [0, 7.5],
      use: "reception",
    },
    {
      id: "emergency",
      label: "Emergency",
      rect: { x: 11, z: 6.35, w: 12, d: 9.3 },
      doorX: 10.5,
      point: [10.5, 6],
      use: "beds",
    },
    {
      id: "diagnostics",
      label: "Diagnostics",
      rect: { x: -11.5, z: -6.35, w: 11, d: 9.3 },
      doorX: -11,
      point: [-11, -6],
      use: "diagnostics",
    },
    {
      id: "treatment",
      label: "Treatment",
      rect: { x: 11, z: -6.35, w: 12, d: 9.3 },
      doorX: 11,
      point: [11, -6],
      use: "consultation",
    },
  ],
  1: [
    {
      id: "ward-a",
      label: "Ward A",
      rect: { x: -11.5, z: -6.35, w: 11, d: 9.3 },
      doorX: -11,
      point: [-11, -6],
      use: "beds",
    },
    {
      id: "theatre",
      label: "Operating theatre",
      rect: { x: 8, z: -6.35, w: 6, d: 9.3 },
      doorX: 8,
      point: [9, -4.5],
      use: "theatre",
    },
    {
      id: "consult-a",
      label: "Consultation 1",
      rect: { x: 14, z: -6.35, w: 6, d: 9.3 },
      doorX: 14,
      point: [14, -5],
      use: "consultation",
    },
    {
      id: "ward-b",
      label: "Ward B",
      rect: { x: -11.5, z: 6.35, w: 11, d: 9.3 },
      doorX: -11,
      point: [-11, 6],
      use: "beds",
    },
    {
      id: "consult-b",
      label: "Consultation 2",
      rect: { x: 9, z: 6.35, w: 8, d: 9.3 },
      doorX: 9,
      point: [9, 5.5],
      use: "consultation",
    },
    {
      id: "consult-c",
      label: "Consultation 3",
      rect: { x: 15, z: 6.35, w: 4, d: 9.3 },
      doorX: 15,
      point: [15, 5.5],
      use: "consultation",
    },
  ],
  2: [
    { id: "neonatal", label: "Neonatal Special Care", rect: { x: -11.5, z: -6.35, w: 11, d: 9.3 }, doorX: -11, point: [-11, -6], use: "beds" },
    { id: "maternity", label: "Maternity & Delivery", rect: { x: -11.5, z: 6.35, w: 11, d: 9.3 }, doorX: -11, point: [-11, 6], use: "beds" },
    { id: "inpatient", label: "Inpatient Ward", rect: { x: 8, z: -6.35, w: 8, d: 9.3 }, doorX: 8, point: [8, -6], use: "beds" },
    { id: "specialist", label: "Specialist Consultation", rect: { x: 14.5, z: -6.35, w: 5, d: 9.3 }, doorX: 14.5, point: [14.5, -6], use: "consultation" },
    { id: "records", label: "Administration & Medical Records", rect: { x: 8, z: 6.35, w: 8, d: 9.3 }, doorX: 8, point: [8, 6], use: "consultation" },
    { id: "staff", label: "Staff & Support", rect: { x: 14.5, z: 6.35, w: 5, d: 9.3 }, doorX: 14.5, point: [14.5, 6], use: "diagnostics" },
  ],
};

export const hospitalMachineInventory = [
  { id: "ct-scanner", name: "CT scanner", department: "Diagnostic imaging" },
  { id: "x-ray", name: "Digital X-ray unit", department: "Diagnostic imaging" },
  { id: "ultrasound", name: "Ultrasound scanner", department: "Diagnostic imaging and maternity" },
  { id: "patient-monitor", name: "Multiparameter patient monitor", department: "Emergency, wards and maternity" },
  { id: "ventilator", name: "Mechanical ventilator", department: "Emergency and critical care" },
  { id: "incubator", name: "Neonatal incubator", department: "Neonatal special care" },
  { id: "anaesthesia-workstation", name: "Anaesthesia workstation", department: "Operating theatre" },
  { id: "operating-light", name: "Ceiling-mounted surgical light", department: "Operating theatre" },
  { id: "autoclave", name: "Medical autoclave / sterilizer", department: "Staff and sterile support" },
] as const;

export const hospitalRoomNotes: Record<HospitalRoom["use"], string> = {
  reception: "Visitor check-in and hospital information.",
  waiting: "Seating for patients and visitors.",
  beds: "Bed bays with bedside monitoring.",
  theatre: "The hospital’s operating suite.",
  consultation: "A private room for a consultation.",
  diagnostics: "The hospital’s diagnostic services.",
};

export const hospitalDoorZ = (room: HospitalRoom) => Math.sign(room.rect.z) * 1.7;

export function hospitalWalls(floor: HospitalFloor): HospitalRect[] {
  return hospitalRooms[floor]
    .flatMap((room) => {
      const { x, z, w, d } = room.rect;
      const left = x - w / 2;
      const right = x + w / 2;
      const gap = room.id === "reception" ? 1.5 : 0.88;
      return [
        {
          x: (left + room.doorX - gap) / 2,
          z: hospitalDoorZ(room),
          w: room.doorX - gap - left,
          d: 0.17,
        },
        {
          x: (right + room.doorX + gap) / 2,
          z: hospitalDoorZ(room),
          w: right - room.doorX - gap,
          d: 0.17,
        },
        { x: left, z, w: 0.17, d },
        { x: right, z, w: 0.17, d },
      ];
    })
    .filter(
      (rect, i, all) =>
        all.findIndex(
          (other) =>
            other.x === rect.x && other.z === rect.z && other.w === rect.w && other.d === rect.d,
        ) === i,
    );
}

export const hospitalLiftBounds = { x: 2.5, z: -7.35, w: 2.8, d: 3.4 };
export const hospitalStairVoid = { x: -2.2, z: -5.75, w: 5.25, d: 6.62 };

export function hospitalFurnishings(room: HospitalRoom): HospitalRect[] {
  const { x, z, w } = room.rect;
  const back = z + Math.sign(z) * 2.65;
  switch (room.use) {
    case "beds":
      return [-1, 0, 1].map((i) => ({ x: x + i * (w / 3.25), z: back, w: 1.66, d: 2.9 }));
    case "reception":
      return [{ x, z: 4.45, w: 4.85, d: 1.6 }];
    case "waiting":
      return [-1, 1].flatMap((side) =>
        [4.2, 8.4].map((row) => ({ x: x + side * 3, z: row, w: 3.2, d: 0.83 })),
      );
    case "theatre":
      return [
        { x, z: back - Math.sign(z) * 0.8, w: 1.45, d: 2.72 },
        { x: x - 2.05, z: back, w: 0.95, d: 1.3 },
      ];
    case "consultation":
      return [
        { x: x - w * 0.25, z: back, w: Math.min(1.5, w * 0.39), d: 1.06 },
        { x: x + w * 0.26, z: back - Math.sign(z) * 0.37, w: 1.05, d: 2.25 },
      ];
    case "diagnostics":
      return [
        { x: x - 2.6, z: back, w: 3.5, d: 1.12 },
        { x: x + 2.8, z: back, w: 2.35, d: 1.6 },
      ];
  }
}

export const hospitalParking = [8.3, 12.7, 17.1].flatMap((x) =>
  [14.6, 22.3].map((z) => ({ x, z, w: 2.15, d: 3.8 })),
);
export const hospitalAmbulance = { x: -17.4, z: 12, w: 2.55, d: 5 };
export const hospitalBeds = [
  { x: -9.3, z: 12, w: 5.8, d: 1.15 },
  { x: 7.1, z: 11.8, w: 7, d: 1.1 },
  { x: -19.9, z: 13.5, w: 1.8, d: 8 },
];

function near([x, z]: WalkPoint, rect: HospitalRect, margin = 0.24) {
  return Math.abs(x - rect.x) < rect.w / 2 + margin && Math.abs(z - rect.z) < rect.d / 2 + margin;
}

const indoorObstacles = ([0, 1, 2] as const).map((floor) => [
  ...hospitalWalls(floor),
  ...hospitalRooms[floor].flatMap(hospitalFurnishings),
  hospitalLiftBounds,
  hospitalStairVoid,
]);

export function canWalkInHospital(area: HospitalArea, p: WalkPoint) {
  const [x, z] = p;
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (area === "grounds") {
    if (
      x < -22 ||
      x > 22 ||
      z < -14.5 ||
      z > 25.5 ||
      (Math.abs(x) < 17.35 && z < 11.55 && z > -11.4)
    )
      return false;
    return ![...hospitalParking, ...hospitalBeds, hospitalAmbulance].some((rect) => near(p, rect));
  }
  return (
    Math.abs(x) <= 16.65 &&
    Math.abs(z) <= 10.65 &&
    !indoorObstacles[area]!.some((rect) => near(p, rect))
  );
}

export function hospitalRoute(area: HospitalArea, from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (point) => canWalkInHospital(area, point), 9000);
}

export const hospitalPoint = ([x, z]: WalkPoint, area: HospitalArea): RoomPoint => [
  x,
  area === 2 ? hospital.rise * 2 : area === 1 ? hospital.rise : 0,
  z,
];

const stairSteps = 18;
export const hospitalStairSteps = Array.from({ length: stairSteps }, (_, i): RoomPoint => [
  hospital.stairX,
  (hospital.rise * (i + 1)) / stairSteps,
  hospital.stairBottom + ((hospital.stairTop - hospital.stairBottom) * (i + 0.5)) / stairSteps,
]);

export const hospitalUpperStairSteps: RoomPoint[] = hospitalStairSteps
  .slice()
  .reverse()
  .map(([x, y, z]): RoomPoint => [hospital.upperStairX, hospital.rise * 2 - y, z]);

export function hospitalStairPath(from: HospitalFloor, direction: "up" | "down" = "down"): RoomPoint[] {
  const lowerLanding: RoomPoint = [hospital.stairX, hospital.rise, hospital.stairTop];
  const upperLanding: RoomPoint = [hospital.upperStairX, hospital.rise, hospital.stairTop];
  if (direction === "up" && from === 0) return [...hospitalStairSteps, hospitalPoint(hospital.upperApproach, 1)];
  if (direction === "up" && from === 1) return [upperLanding, ...hospitalUpperStairSteps, hospitalPoint(hospital.topApproach, 2)];
  if (direction === "down" && from === 2) return [...hospitalUpperStairSteps.slice().reverse(), hospitalPoint(hospital.upperApproach, 1)];
  return [lowerLanding, ...hospitalStairSteps.slice().reverse(), hospitalPoint(hospital.lowerApproach, 0)];
}
