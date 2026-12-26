import { WORLD_PALETTE } from "@/components/3d/world-theme";

export type ClinicPoint = readonly [number, number];
export type ClinicRect = Readonly<{ x: number; z: number; width: number; depth: number }>;
export type ClinicDoorSide = "north" | "south" | "east" | "west";
export type ClinicRoom = ClinicRect & Readonly<{
  id: string;
  name: string;
  description: string;
  color: string;
  door: Readonly<{ side: ClinicDoorSide; center: ClinicPoint; width: number }>;
  approach: ClinicPoint;
}>;

/**
 * Blueprint-derived single-storey plan. Coordinates are scene metres, centred on the building.
 * The drawing has no dimension scale; these proportions preserve its room adjacency and circulation.
 */
export const CLINIC_BUILDING = {
  width: 44,
  depth: 36,
  wallHeight: 3.1,
  cutawayWallHeight: 2.15,
  wallThickness: 0.16,
} as const;

export const CLINIC_ROOMS: readonly ClinicRoom[] = [
  {
    id: "doctor-consultation-1",
    name: "Doctor's Consultation Room 1",
    description: "Private consultation desk and examination couch.",
    x: -22, z: -18, width: 8, depth: 10,
    door: { side: "south", center: [-18, -8], width: 1.8 },
    approach: [-18, -9.35],
    color: WORLD_PALETTE.tileBath,
  },
  {
    id: "doctor-consultation-2",
    name: "Doctor's Consultation Room 2",
    description: "Second private consultation room.",
    x: -14, z: -18, width: 8, depth: 10,
    door: { side: "south", center: [-10, -8], width: 1.8 },
    approach: [-10, -9.35],
    color: WORLD_PALETTE.tileLight,
  },
  {
    id: "emergency-treatment",
    name: "Emergency Treatment Room",
    description: "Treatment bed, trolley and clinical storage beside the ambulance side of the facility.",
    x: -6, z: -18, width: 8, depth: 10,
    door: { side: "south", center: [-2, -8], width: 1.8 },
    approach: [-2, -9.35],
    color: WORLD_PALETTE.tileBathShade,
  },
  {
    id: "nurses-station",
    name: "Nurses' Station",
    description: "Central nursing desk serving consultation, treatment and observation rooms.",
    x: 2, z: -18, width: 10, depth: 10,
    door: { side: "south", center: [7, -8], width: 1.8 },
    approach: [7, -9.35],
    color: WORLD_PALETTE.tileLight,
  },
  {
    id: "laboratory-diagnostics",
    name: "Laboratory / Diagnostic Room",
    description: "Diagnostic bench, sample storage and laboratory equipment.",
    x: 12, z: -18, width: 10, depth: 10,
    door: { side: "south", center: [17, -8], width: 1.8 },
    approach: [17, -9.35],
    color: WORLD_PALETTE.tileBath,
  },
  {
    id: "patient-waiting",
    name: "Patient Waiting Area",
    description: "Visitor seating with a direct route to reception and the main corridor.",
    x: -22, z: -4, width: 10, depth: 8,
    door: { side: "south", center: [-17, 4], width: 2 },
    approach: [-17, 2.55],
    color: WORLD_PALETTE.tileLight,
  },
  {
    id: "patient-observation",
    name: "Patient Observation Ward",
    description: "A multi-bed observation space with clear access from the main corridor.",
    x: 2, z: -4, width: 20, depth: 8,
    door: { side: "south", center: [12, 4], width: 2 },
    approach: [12, 2.55],
    color: WORLD_PALETTE.tileBath,
  },
  {
    id: "triage-records",
    name: "Triage & Records Desk",
    description: "Initial assessment and patient-records counter beside the public entrance.",
    x: -22, z: 8, width: 8, depth: 10,
    door: { side: "north", center: [-18, 8], width: 1.8 },
    approach: [-18, 9.35],
    color: WORLD_PALETTE.tileLight,
  },
  {
    id: "reception",
    name: "Patient Reception",
    description: "Main information and check-in counter.",
    x: -14, z: 8, width: 8, depth: 10,
    door: { side: "north", center: [-10, 8], width: 1.8 },
    approach: [-10, 9.35],
    color: WORLD_PALETTE.tileLight,
  },
  {
    id: "pharmacy-dispensary",
    name: "Pharmacy Dispensary",
    description: "Dispensary counter and medicine shelving. No unsupported medicine sale is simulated.",
    x: -6, z: 8, width: 8, depth: 10,
    door: { side: "north", center: [-2, 8], width: 1.8 },
    approach: [-2, 9.35],
    color: WORLD_PALETTE.cityLawn,
  },
  {
    id: "maternity-observation",
    name: "Maternity & Observation Unit",
    description: "Maternity beds and screened observation spaces.",
    x: 6, z: 8, width: 8, depth: 10,
    door: { side: "north", center: [10, 8], width: 1.8 },
    approach: [10, 9.35],
    color: WORLD_PALETTE.tileBath,
  },
  {
    id: "diagnostics-staff",
    name: "Diagnostics & Staff",
    description: "Staff workstations and diagnostic support area.",
    x: 14, z: 8, width: 8, depth: 10,
    door: { side: "north", center: [18, 8], width: 1.8 },
    approach: [18, 9.35],
    color: WORLD_PALETTE.concrete,
  },
];

function roomWallSegments(room: ClinicRoom): ClinicRect[] {
  const { side, center, width } = room.door;
  const gapStart = (side === "north" || side === "south" ? center[0] : center[1]) - width / 2;
  const gapEnd = gapStart + width;
  const thickness = CLINIC_BUILDING.wallThickness;
  const walls: ClinicRect[] = [];
  const fullWall = (edge: "north" | "south" | "east" | "west"): ClinicRect => {
    if (edge === "north")
      return { x: room.x, z: room.z - thickness / 2, width: room.width, depth: thickness };
    if (edge === "south")
      return {
        x: room.x,
        z: room.z + room.depth - thickness / 2,
        width: room.width,
        depth: thickness,
      };
    if (edge === "west")
      return { x: room.x - thickness / 2, z: room.z, width: thickness, depth: room.depth };
    return {
      x: room.x + room.width - thickness / 2,
      z: room.z,
      width: thickness,
      depth: room.depth,
    };
  };

  for (const edge of ["north", "south", "east", "west"] as const) {
    if (edge !== side) {
      walls.push(fullWall(edge));
      continue;
    }
    if (edge === "north" || edge === "south") {
      const z = edge === "north" ? room.z : room.z + room.depth;
      if (gapStart > room.x)
        walls.push({
          x: room.x,
          z: z - thickness / 2,
          width: gapStart - room.x,
          depth: thickness,
        });
      if (gapEnd < room.x + room.width)
        walls.push({
          x: gapEnd,
          z: z - thickness / 2,
          width: room.x + room.width - gapEnd,
          depth: thickness,
        });
    } else {
      const x = edge === "west" ? room.x : room.x + room.width;
      if (gapStart > room.z)
        walls.push({
          x: x - thickness / 2,
          z: room.z,
          width: thickness,
          depth: gapStart - room.z,
        });
      if (gapEnd < room.z + room.depth)
        walls.push({
          x: x - thickness / 2,
          z: gapEnd,
          width: thickness,
          depth: room.z + room.depth - gapEnd,
        });
    }
  }
  return walls;
}

/** Shared partitions are emitted once even though they bound two adjacent rooms. */
const wallKey = (wall: ClinicRect) =>
  [wall.x, wall.z, wall.width, wall.depth].map((value) => value.toFixed(3)).join(":");

export const CLINIC_WALLS: readonly ClinicRect[] = [
  ...new Map(
    CLINIC_ROOMS.flatMap(roomWallSegments).map((wall) => [wallKey(wall), wall] as const),
  ).values(),
];

export const CLINIC_CORRIDORS: readonly ClinicRect[] = [
  { x: -22, z: -8, width: 44, depth: 4 },
  { x: -22, z: 4, width: 44, depth: 4 },
  { x: -12, z: -4, width: 14, depth: 8 },
  { x: 2, z: 8, width: 4, depth: 10 },
];

export const CLINIC_SPAWN: ClinicPoint = [4, 16];
export const CLINIC_ENTRY = { x: 4, z: 18, width: 4 } as const;

export const CLINIC_ROOM_APPROACH: Readonly<Record<string, ClinicPoint>> = {
  // Stable aliases consumed by the existing player visit and NPC medical-care adapters.
  reception: [-10, 9.35],
  waiting: [-17, 2.55],
  exam: [-18, -9.35],
  "doctor-consultation-1": [-18, -9.35],
  "doctor-consultation-2": [-10, -9.35],
  "emergency-treatment": [-2, -9.35],
  "nurses-station": [7, -9.35],
  "laboratory-diagnostics": [17, -9.35],
  "patient-waiting": [-17, 2.55],
  "patient-observation": [12, 2.55],
  "triage-records": [-18, 9.35],
  "pharmacy-dispensary": [-2, 9.35],
  "maternity-observation": [10, 9.35],
  "diagnostics-staff": [18, 9.35],
};

export const CLINIC_ROOM_ACTIONS: Readonly<Record<string, readonly string[]>> = {
  reception: ["clinic-information", "clinic-careers"],
  "triage-records": ["clinic-information"],
  "patient-waiting": ["clinic-waiting-area", "clinic-wellness"],
  "maternity-observation": ["clinic-wellness"],
};

export const CLINIC_MAP_ACTION_IDS = [
  "clinic-information",
  "clinic-wellness",
  "clinic-careers",
  "clinic-waiting-area",
] as const;

export const CLINIC_FIXTURE_ROOMS: Readonly<Record<string, string>> = {
  "clinic-reception": "reception",
  "clinic-triage-records": "triage-records",
  "clinic-waiting-seats": "patient-waiting",
  "clinic-consultation-1": "doctor-consultation-1",
  "clinic-consultation-2": "doctor-consultation-2",
  "clinic-emergency-bed": "emergency-treatment",
  "clinic-nurses-station": "nurses-station",
  "clinic-lab-bench": "laboratory-diagnostics",
  "clinic-observation-beds": "patient-observation",
  "clinic-pharmacy": "pharmacy-dispensary",
  "clinic-maternity-beds": "maternity-observation",
  "clinic-diagnostics-desk": "diagnostics-staff",
};

export const CLINIC_SOLIDS: readonly ClinicRect[] = [
  { x: -19.5, z: 12.55, width: 3, depth: 0.9 },
  { x: -11.5, z: 12.55, width: 3, depth: 0.9 },
  { x: -3.7, z: 12.8, width: 3.4, depth: 0.9 },
  { x: -20.2, z: -13.95, width: 1.4, depth: 1.9 },
  { x: -17.8, z: -13.45, width: 2.5, depth: 0.9 },
  { x: -12.2, z: -13.95, width: 1.4, depth: 1.9 },
  { x: -9.8, z: -13.45, width: 2.5, depth: 0.9 },
  { x: -2.75, z: -14.1, width: 1.5, depth: 2.2 },
  { x: -0.9, z: -13.5, width: 0.5, depth: 0.55 },
  { x: 5.6, z: -13.45, width: 2.8, depth: 0.9 },
  { x: 15.4, z: -13.4, width: 3.2, depth: 0.9 },
  { x: -19.25, z: 0.05, width: 4.5, depth: 0.9 },
  { x: 7.05, z: -1.8, width: 1.5, depth: 2.2 },
  { x: 11.25, z: -1.8, width: 1.5, depth: 2.2 },
  { x: 15.45, z: -1.8, width: 1.5, depth: 2.2 },
  { x: 9.84, z: -1.975, width: 0.12, depth: 2.55 },
  { x: 13.94, z: -1.975, width: 0.12, depth: 2.55 },
  { x: 7.45, z: 11.9, width: 1.5, depth: 2.2 },
  { x: 11.05, z: 11.9, width: 1.5, depth: 2.2 },
  { x: 9.94, z: 11.75, width: 0.12, depth: 2.5 },
  { x: 16.4, z: 12.55, width: 3.2, depth: 0.9 },
];
export const CLINIC_PARKING = [
  { x: 23, z: 14, width: 3, depth: 6 },
  { x: 27, z: 14, width: 3, depth: 6 },
  { x: 23, z: 6, width: 3, depth: 6 },
  { x: 27, z: 6, width: 3, depth: 6 },
] as const;

export const CLINIC_EXTERIOR = {
  yardWidth: 68,
  yardDepth: 58,
  waterTower: [27, -19] as ClinicPoint,
  ambulance: [-28, -3] as ClinicPoint,
  securityPost: [-6, 25] as ClinicPoint,
  visitorGateX: 4,
  ambulanceGateX: -26,
} as const;

export function clinicRoomAt(x: number, z: number) {
  return CLINIC_ROOMS.find(
    (room) =>
      x >= room.x &&
      x < room.x + room.width &&
      z >= room.z &&
      z < room.z + room.depth,
  );
}
