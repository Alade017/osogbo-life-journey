import { WORLD_PALETTE } from "@/components/3d/world-theme";

export type ClinicPoint = readonly [number, number];
export type ClinicRect = Readonly<{ x: number; z: number; width: number; depth: number }>;
export type ClinicDoorSide = "north" | "south" | "east" | "west";
export type ClinicRoom = ClinicRect &
  Readonly<{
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
  cutawayWallHeight: 3.15,
  wallThickness: 0.22,
} as const;

/**
 * Visual scale of the whole clinic (building, yard, props). Layout data, walking and collisions
 * stay in layout metres; the scene is drawn at this scale and the character is placed at
 * layout position × CLINIC_SCALE, so the clinic reads smaller against a character-sized camera.
 */
export const CLINIC_SCALE = 0.75;

export const CLINIC_ROOMS: readonly ClinicRoom[] = [
  {
    id: "doctor-consultation-1",
    name: "Doctor's Consultation Room 1",
    description: "Private consultation desk and examination couch.",
    x: -22,
    z: -18,
    width: 8,
    depth: 10,
    door: { side: "south", center: [-18, -8], width: 1.8 },
    approach: [-18, -9.35],
    color: WORLD_PALETTE.tileBath,
  },
  {
    id: "doctor-consultation-2",
    name: "Doctor's Consultation Room 2",
    description: "Second private consultation room.",
    x: -14,
    z: -18,
    width: 8,
    depth: 10,
    door: { side: "south", center: [-10, -8], width: 1.8 },
    approach: [-10, -9.35],
    color: WORLD_PALETTE.tileLight,
  },
  {
    id: "emergency-treatment",
    name: "Emergency Treatment Room",
    description:
      "Treatment bed, trolley and clinical storage beside the ambulance side of the facility.",
    x: -6,
    z: -18,
    width: 8,
    depth: 10,
    door: { side: "south", center: [-2, -8], width: 1.8 },
    approach: [-2, -9.35],
    color: WORLD_PALETTE.tileBathShade,
  },
  {
    id: "nurses-station",
    name: "Nurses' Station",
    description: "Central nursing desk serving consultation, treatment and observation rooms.",
    x: 2,
    z: -18,
    width: 10,
    depth: 10,
    door: { side: "south", center: [7, -8], width: 1.8 },
    approach: [7, -9.35],
    color: WORLD_PALETTE.tileLight,
  },
  {
    id: "laboratory-diagnostics",
    name: "Laboratory / Diagnostic Room",
    description: "Diagnostic bench, sample storage and laboratory equipment.",
    x: 12,
    z: -18,
    width: 10,
    depth: 10,
    door: { side: "south", center: [17, -8], width: 1.8 },
    approach: [17, -9.35],
    color: WORLD_PALETTE.tileBath,
  },
  {
    id: "patient-waiting",
    name: "Patient Waiting Area",
    description: "Visitor seating with a direct route to reception and the main corridor.",
    x: -22,
    z: -4,
    width: 10,
    depth: 8,
    door: { side: "south", center: [-17, 4], width: 2 },
    approach: [-17, 2.55],
    color: WORLD_PALETTE.tileLight,
  },
  {
    id: "patient-observation",
    name: "Patient Observation Ward",
    description: "A multi-bed observation space with clear access from the main corridor.",
    x: 2,
    z: -4,
    width: 20,
    depth: 8,
    door: { side: "south", center: [12, 4], width: 2 },
    approach: [12, 2.55],
    color: WORLD_PALETTE.tileBath,
  },
  {
    id: "triage-records",
    name: "Triage & Records Desk",
    description: "Initial assessment and patient-records counter beside the public entrance.",
    x: -22,
    z: 8,
    width: 8,
    depth: 10,
    door: { side: "north", center: [-18, 8], width: 1.8 },
    approach: [-18, 9.35],
    color: WORLD_PALETTE.tileLight,
  },
  {
    id: "reception",
    name: "Patient Reception",
    description: "Main information and check-in counter.",
    x: -14,
    z: 8,
    width: 8,
    depth: 10,
    door: { side: "north", center: [-10, 8], width: 1.8 },
    approach: [-10, 9.35],
    color: WORLD_PALETTE.tileLight,
  },
  {
    id: "pharmacy-dispensary",
    name: "Pharmacy Dispensary",
    description:
      "Dispensary counter and medicine shelving. No unsupported medicine sale is simulated.",
    x: -6,
    z: 8,
    width: 8,
    depth: 10,
    door: { side: "north", center: [-2, 8], width: 1.8 },
    approach: [-2, 9.35],
    color: WORLD_PALETTE.cityLawn,
  },
  {
    id: "maternity-observation",
    name: "Maternity & Observation Unit",
    description: "Maternity beds and screened observation spaces.",
    x: 6,
    z: 8,
    width: 8,
    depth: 10,
    door: { side: "north", center: [10, 8], width: 1.8 },
    approach: [10, 9.35],
    color: WORLD_PALETTE.tileBath,
  },
  {
    id: "diagnostics-staff",
    name: "Diagnostics & Staff",
    description: "Staff workstations and diagnostic support area.",
    x: 14,
    z: 8,
    width: 8,
    depth: 10,
    door: { side: "north", center: [18, 8], width: 1.8 },
    approach: [18, 9.35],
    color: WORLD_PALETTE.concrete,
  },
];

type ClinicWallEdge = {
  axis: "horizontal" | "vertical";
  coordinate: number;
  start: number;
  end: number;
};

const clinicWallEdges: ClinicWallEdge[] = [];
const clinicDoorGaps: ClinicWallEdge[] = [];

// Main public entrance opens the southern facade into the entrance lobby.
clinicDoorGaps.push({
  axis: "horizontal",
  coordinate: 18,
  start: 2,
  end: 6,
});

for (const room of CLINIC_ROOMS) {
  const edges: readonly [ClinicWallEdge["axis"], number, number, number, ClinicDoorSide][] = [
    ["horizontal", room.z, room.x, room.x + room.width, "north"],
    ["horizontal", room.z + room.depth, room.x, room.x + room.width, "south"],
    ["vertical", room.x, room.z, room.z + room.depth, "west"],
    ["vertical", room.x + room.width, room.z, room.z + room.depth, "east"],
  ];
  for (const [axis, coordinate, start, end, side] of edges) {
    clinicWallEdges.push({ axis, coordinate, start, end });
    if (room.door.side !== side) continue;
    const along = axis === "horizontal" ? room.door.center[0] : room.door.center[1];
    const gapStart = Math.max(start, along - room.door.width / 2);
    const gapEnd = Math.min(end, along + room.door.width / 2);
    if (gapEnd > gapStart) clinicDoorGaps.push({ axis, coordinate, start: gapStart, end: gapEnd });
  }
}

/**
 * Build each physical partition once. Door openings are subtracted from the combined
 * shared boundary, so a neighbouring room's full wall cannot accidentally seal a door.
 */
function buildClinicWalls(): ClinicRect[] {
  const thickness = CLINIC_BUILDING.wallThickness;
  const groups = new Map<string, ClinicWallEdge[]>();
  for (const edge of clinicWallEdges) {
    const key = edge.axis + ":" + edge.coordinate.toFixed(3);
    const group = groups.get(key) ?? [];
    group.push(edge);
    groups.set(key, group);
  }

  const walls: ClinicRect[] = [];
  for (const [key, edges] of groups) {
    const [axis, coordinateText] = key.split(":") as ["horizontal" | "vertical", string];
    const coordinate = Number(coordinateText);
    // Only the outer walls remain. Interior partitions were removed so the floor reads as one space.
    const onOuterWall =
      axis === "horizontal"
        ? Math.abs(Math.abs(coordinate) - CLINIC_BUILDING.depth / 2) < 0.01
        : Math.abs(Math.abs(coordinate) - CLINIC_BUILDING.width / 2) < 0.01;
    if (!onOuterWall) continue;
    const spans = edges.map(({ start, end }) => [start, end] as const).sort((a, b) => a[0] - b[0]);
    const merged: [number, number][] = [];
    for (const [start, end] of spans) {
      const previous = merged.at(-1);
      if (previous && start <= previous[1] + 0.001) previous[1] = Math.max(previous[1], end);
      else merged.push([start, end]);
    }

    const gaps = clinicDoorGaps
      .filter((gap) => gap.axis === axis && Math.abs(gap.coordinate - coordinate) < 0.001)
      .map(({ start, end }) => [start, end] as const)
      .sort((a, b) => a[0] - b[0]);

    for (const [spanStart, spanEnd] of merged) {
      let cursor = spanStart;
      for (const [gapStart, gapEnd] of gaps) {
        if (gapEnd <= cursor || gapStart >= spanEnd) continue;
        if (gapStart > cursor) {
          const length = gapStart - cursor;
          walls.push(
            axis === "horizontal"
              ? { x: cursor, z: coordinate - thickness / 2, width: length, depth: thickness }
              : { x: coordinate - thickness / 2, z: cursor, width: thickness, depth: length },
          );
        }
        cursor = Math.max(cursor, gapEnd);
      }
      if (cursor < spanEnd) {
        const length = spanEnd - cursor;
        walls.push(
          axis === "horizontal"
            ? { x: cursor, z: coordinate - thickness / 2, width: length, depth: thickness }
            : { x: coordinate - thickness / 2, z: cursor, width: thickness, depth: length },
        );
      }
    }
  }
  return walls;
}

export const CLINIC_WALLS: readonly ClinicRect[] = buildClinicWalls();

export const CLINIC_CORRIDORS: readonly ClinicRect[] = [
  { x: -22, z: -8, width: 44, depth: 4 },
  { x: -22, z: 4, width: 44, depth: 4 },
  { x: -12, z: -4, width: 14, depth: 8 },
  { x: 2, z: 8, width: 4, depth: 10 },
];

export const CLINIC_SPAWN: ClinicPoint = [4, 16];
export const CLINIC_ENTRY = { x: 4, z: 18, width: 4 } as const;

// Stable aliases consumed by the existing player visit and NPC medical-care adapters.
// Typed as literal points so these three lookups never come back undefined.
export const CLINIC_STABLE_APPROACH = {
  reception: [-10, 9.35],
  waiting: [-17, 2.55],
  exam: [-18, -9.35],
} as const satisfies Readonly<Record<string, ClinicPoint>>;

export const CLINIC_ROOM_APPROACH: Readonly<Record<string, ClinicPoint>> = {
  ...CLINIC_STABLE_APPROACH,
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
  { x: -12.3, z: 12.45, width: 4.6, depth: 1.05 },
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

const YARD_FENCE_THICKNESS = 0.3;
const yardHalfWidth = CLINIC_EXTERIOR.yardWidth / 2;
const yardHalfDepth = CLINIC_EXTERIOR.yardDepth / 2;

/**
 * Yard fence as walkable barriers. The south fence has two gates (ambulance and visitor) that are
 * left open: x -30..-22 and 0..8, matching the gate widths drawn in the scene.
 */
export const CLINIC_YARD_FENCE: readonly ClinicRect[] = [
  // Rear (north) fence and both side fences, full length.
  {
    x: -yardHalfWidth,
    z: -yardHalfDepth,
    width: CLINIC_EXTERIOR.yardWidth,
    depth: YARD_FENCE_THICKNESS,
  },
  {
    x: -yardHalfWidth,
    z: -yardHalfDepth,
    width: YARD_FENCE_THICKNESS,
    depth: CLINIC_EXTERIOR.yardDepth,
  },
  {
    x: yardHalfWidth - YARD_FENCE_THICKNESS,
    z: -yardHalfDepth,
    width: YARD_FENCE_THICKNESS,
    depth: CLINIC_EXTERIOR.yardDepth,
  },
  // South (front) fence, split by the ambulance gate (x -30..-22) and the visitor gate (x 0..8).
  {
    x: -yardHalfWidth,
    z: yardHalfDepth - YARD_FENCE_THICKNESS,
    width: 4,
    depth: YARD_FENCE_THICKNESS,
  },
  { x: -22, z: yardHalfDepth - YARD_FENCE_THICKNESS, width: 22, depth: YARD_FENCE_THICKNESS },
  { x: 8, z: yardHalfDepth - YARD_FENCE_THICKNESS, width: 26, depth: YARD_FENCE_THICKNESS },
];

/** Footprints of the yard's vehicles, posts, trees and bins, so the character walks around them. */
export const CLINIC_YARD_SOLIDS: readonly ClinicRect[] = [
  // Ambulance, centred on its position.
  {
    x: CLINIC_EXTERIOR.ambulance[0] - 1.2,
    z: CLINIC_EXTERIOR.ambulance[1] - 2.6,
    width: 2.4,
    depth: 5.2,
  },
  // Water tower legs and tank.
  {
    x: CLINIC_EXTERIOR.waterTower[0] - 2.2,
    z: CLINIC_EXTERIOR.waterTower[1] - 2.2,
    width: 4.4,
    depth: 4.4,
  },
  // Security post.
  {
    x: CLINIC_EXTERIOR.securityPost[0] - 2.35,
    z: CLINIC_EXTERIOR.securityPost[1] - 2.35,
    width: 4.7,
    depth: 4.7,
  },
  // Parked cars.
  { x: 23 - 0.95, z: 13 - 2.05, width: 1.9, depth: 4.1 },
  { x: 27 - 0.95, z: 5 - 2.05, width: 1.9, depth: 4.1 },
  // Small store block by the water tower.
  { x: 29 - 1.05, z: -13 - 0.85, width: 2.1, depth: 1.7 },
  // Trees: trunk and canopy radius scale with the drawn scale.
  { x: -29 - 1.4, z: -17 - 1.4, width: 2.8, depth: 2.8 },
  { x: 30 - 1.3, z: 17 - 1.3, width: 2.6, depth: 2.6 },
  { x: -29 - 1.1, z: 15 - 1.1, width: 2.2, depth: 2.2 },
  { x: 17 - 1, z: -25 - 1, width: 2, depth: 2 },
  // Clinic sign posts. The board is overhead, so only the two posts block walking.
  { x: 4 - 3.7 - 0.15, z: 21.1 - 0.15, width: 0.3, depth: 0.3 },
  { x: 4 + 3.7 - 0.15, z: 21.1 - 0.15, width: 0.3, depth: 0.3 },
];

export function clinicRoomAt(x: number, z: number) {
  return CLINIC_ROOMS.find(
    (room) => x >= room.x && x < room.x + room.width && z >= room.z && z < room.z + room.depth,
  );
}
