import { WORLD_PALETTE } from "@/components/3d/world-theme";
import { clinicFurnitureSolids } from "./clinic-furniture";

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
 * Single-storey plan. Coordinates are layout metres, centred on the building.
 * The building is 20 m wide and 24 m deep, with six rooms around two corridors and an entrance lobby.
 */
export const CLINIC_BUILDING = {
  width: 20,
  depth: 24,
  wallHeight: 3.1,
  cutawayWallHeight: 3.15,
  wallThickness: 0.22,
} as const;

/**
 * Visual scale of the whole clinic (building, yard, props). Layout data, walking and collisions
 * stay in layout metres; the scene is drawn at this scale and the character is placed at
 * layout position × CLINIC_SCALE, so the clinic reads smaller against a character-sized camera.
 */
export const CLINIC_SCALE = 0.5;

/**
 * The compound is reduced again: each side scales by 0.8, so it is 36% smaller by area than the
 * original yard. The building stays put.
 * CLINIC_YARD_BASE keeps the original, unscaled yard numbers; the scene draws the yard with them.
 */
export const YARD_SCALE = 0.8;

const yardBox = (rect: ClinicRect): ClinicRect => ({
  x: rect.x * YARD_SCALE,
  z: rect.z * YARD_SCALE,
  width: rect.width * YARD_SCALE,
  depth: rect.depth * YARD_SCALE,
});
const yardPoint = (point: ClinicPoint): ClinicPoint => [
  point[0] * YARD_SCALE,
  point[1] * YARD_SCALE,
];

export const CLINIC_YARD_BASE = {
  yardWidth: 68,
  yardDepth: 58,
  waterTower: [27, -19] as ClinicPoint,
  ambulance: [-28, -3] as ClinicPoint,
  securityPost: [-6, 25] as ClinicPoint,
  visitorGateX: 4,
  ambulanceGateX: -26,
  parking: [
    { x: 23, z: 14, width: 3, depth: 6 },
    { x: 27, z: 14, width: 3, depth: 6 },
    { x: 23, z: 6, width: 3, depth: 6 },
    { x: 27, z: 6, width: 3, depth: 6 },
  ] as ClinicRect[],
} as const;

export const CLINIC_ROOMS: readonly ClinicRoom[] = [
  {
    id: "doctor-consultation-1",
    name: "Consultation Room",
    description: "Private consultation desk and examination couch for the doctors.",
    x: -10,
    z: -12,
    width: 7.6,
    depth: 5.6,
    door: { side: "south", center: [-6.4, -6.4], width: 1.8 },
    approach: [-6.4, -7.48],
    color: WORLD_PALETTE.tileLight,
  },
  {
    id: "emergency-treatment",
    name: "Emergency Treatment Room",
    description:
      "Treatment bed, trolley and clinical storage beside the ambulance side of the facility.",
    x: -2.4,
    z: -12,
    width: 6.4,
    depth: 5.6,
    door: { side: "south", center: [0.8, -6.4], width: 1.8 },
    approach: [0.8, -7.48],
    color: WORLD_PALETTE.tileLight,
  },
  {
    id: "nurses-station",
    name: "Nurses' Station",
    description: "Central nursing desk serving consultation, treatment and observation rooms.",
    x: 4,
    z: -12,
    width: 6,
    depth: 5.6,
    door: { side: "south", center: [7, -6.4], width: 1.8 },
    approach: [7, -7.48],
    color: WORLD_PALETTE.tileLight,
  },
  {
    id: "patient-observation",
    name: "Observation Ward",
    description:
      "Multi-bed observation and maternity beds with screened spaces, reached from the corridor.",
    x: -10,
    z: -3.2,
    width: 13.2,
    depth: 6.4,
    door: { side: "south", center: [-4.8, 3.2], width: 2 },
    approach: [-4.8, 2.12],
    color: WORLD_PALETTE.tileLight,
  },
  {
    id: "laboratory-diagnostics",
    name: "Laboratory & Diagnostics",
    description: "Diagnostic bench, sample storage and staff workstations.",
    x: 3.2,
    z: -3.2,
    width: 6.8,
    depth: 6.4,
    door: { side: "south", center: [6.4, 3.2], width: 2 },
    approach: [6.4, 2.12],
    color: WORLD_PALETTE.tileLight,
  },
  {
    id: "reception",
    name: "Reception & Waiting",
    description: "Check-in counter, triage and records, with visitor seating beside the entrance.",
    x: -10,
    z: 6.4,
    width: 10,
    depth: 5.6,
    door: { side: "north", center: [-4.8, 6.4], width: 2 },
    approach: [-4.8, 7.48],
    color: WORLD_PALETTE.tileLight,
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

// The outer shell is listed explicitly, so every outside wall exists even where no room touches it.
clinicWallEdges.push(
  {
    axis: "horizontal",
    coordinate: -CLINIC_BUILDING.depth / 2,
    start: -CLINIC_BUILDING.width / 2,
    end: CLINIC_BUILDING.width / 2,
  },
  {
    axis: "horizontal",
    coordinate: CLINIC_BUILDING.depth / 2,
    start: -CLINIC_BUILDING.width / 2,
    end: CLINIC_BUILDING.width / 2,
  },
  {
    axis: "vertical",
    coordinate: -CLINIC_BUILDING.width / 2,
    start: -CLINIC_BUILDING.depth / 2,
    end: CLINIC_BUILDING.depth / 2,
  },
  {
    axis: "vertical",
    coordinate: CLINIC_BUILDING.width / 2,
    start: -CLINIC_BUILDING.depth / 2,
    end: CLINIC_BUILDING.depth / 2,
  },
);

// Main public entrance opens the southern facade into the entrance lobby.
clinicDoorGaps.push({
  axis: "horizontal",
  coordinate: CLINIC_BUILDING.depth / 2,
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
  { x: -10, z: -6.4, width: 20, depth: 3.2 },
  { x: -10, z: 3.2, width: 20, depth: 3.2 },
  { x: 0, z: 6.4, width: 10, depth: 5.6 },
];

export const CLINIC_SPAWN: ClinicPoint = [3.2, 9.6];
export const CLINIC_ENTRY = { x: 3.2, z: 12, width: 3.2 } as const;

// Stable aliases consumed by the existing player visit and NPC medical-care adapters.
// Typed as literal points so these three lookups never come back undefined.
export const CLINIC_STABLE_APPROACH = {
  reception: [-4.8, 7.48],
  waiting: [-7.2, 7.48],
  exam: [-6.4, -7.48],
} as const satisfies Readonly<Record<string, ClinicPoint>>;

export const CLINIC_ROOM_APPROACH: Readonly<Record<string, ClinicPoint>> = {
  ...CLINIC_STABLE_APPROACH,
  "doctor-consultation-1": [-6.4, -7.48],
  "emergency-treatment": [0.8, -7.48],
  "nurses-station": [7, -7.48],
  "patient-observation": [-4.8, 2.12],
  "laboratory-diagnostics": [6.4, 2.12],
  reception: [-4.8, 7.48],
};

export const CLINIC_ROOM_ACTIONS: Readonly<Record<string, readonly string[]>> = {
  reception: ["clinic-information", "clinic-careers", "clinic-waiting-area", "clinic-wellness"],
  "patient-observation": ["clinic-wellness"],
};

export const CLINIC_MAP_ACTION_IDS = [
  "clinic-information",
  "clinic-wellness",
  "clinic-careers",
  "clinic-waiting-area",
] as const;

export const CLINIC_FIXTURE_ROOMS: Readonly<Record<string, string>> = {
  "clinic-reception": "reception",
  "clinic-triage-records": "reception",
  "clinic-waiting-seats": "reception",
  "clinic-consultation-1": "doctor-consultation-1",
  "clinic-emergency-bed": "emergency-treatment",
  "clinic-nurses-station": "nurses-station",
  "clinic-lab-bench": "laboratory-diagnostics",
  "clinic-observation-beds": "patient-observation",
  "clinic-maternity-beds": "patient-observation",
  "clinic-diagnostics-desk": "laboratory-diagnostics",
};

/** Interior furniture footprints, from the hospital models placed on each fixture. */
export const CLINIC_SOLIDS: readonly ClinicRect[] = clinicFurnitureSolids();
export const CLINIC_PARKING: readonly ClinicRect[] = CLINIC_YARD_BASE.parking.map(yardBox);

export const CLINIC_EXTERIOR = {
  yardWidth: CLINIC_YARD_BASE.yardWidth * YARD_SCALE,
  yardDepth: CLINIC_YARD_BASE.yardDepth * YARD_SCALE,
  waterTower: yardPoint(CLINIC_YARD_BASE.waterTower),
  ambulance: yardPoint(CLINIC_YARD_BASE.ambulance),
  securityPost: yardPoint(CLINIC_YARD_BASE.securityPost),
  visitorGateX: CLINIC_YARD_BASE.visitorGateX * YARD_SCALE,
  ambulanceGateX: CLINIC_YARD_BASE.ambulanceGateX * YARD_SCALE,
} as const;

/**
 * The street in front of the visitor gate. Walkers can leave the yard onto this band, which
 * spans the road and pavement drawn in the scene (x ±60, and 18 m past the fence).
 */
export const CLINIC_STREET_LANES = {
  walkwayDepth: 2.5,
  kerbDepth: 0.3,
  // Two 11 m lanes (about 6.6 m in the scene after the 0.6 scale): room for two ~1.7 m wide cars side by side in each lane.
  roadDepth: 22,
} as const;

const streetFenceZ = CLINIC_EXTERIOR.yardDepth / 2;
export const CLINIC_STREET = {
  halfWidth: 60,
  nearZ: -streetFenceZ - 6,
  // Walkway, kerb, two-lane road, kerb, walkway, measured from the yard fence.
  farZ:
    streetFenceZ +
    CLINIC_STREET_LANES.walkwayDepth * 2 +
    CLINIC_STREET_LANES.kerbDepth * 2 +
    CLINIC_STREET_LANES.roadDepth,
} as const;

/** The entrance signboard, inside the yard beside the visitor path, facing the street (base metres). */
export const CLINIC_SIGN = { x: -14, z: 25, halfWidth: 4.3 } as const;

const YARD_FENCE_THICKNESS = 0.3;
const yardHalfWidth = CLINIC_YARD_BASE.yardWidth / 2;
const yardHalfDepth = CLINIC_YARD_BASE.yardDepth / 2;

/**
 * Yard fence as walkable barriers, scaled with the compound. The south fence has two gates
 * (ambulance and visitor) that are left open: x -30..-22 and 0..8 before scaling.
 */
export const CLINIC_YARD_FENCE: readonly ClinicRect[] = [
  // Rear (north) fence and both side fences, full length.
  yardBox({
    x: -yardHalfWidth,
    z: -yardHalfDepth,
    width: CLINIC_YARD_BASE.yardWidth,
    depth: YARD_FENCE_THICKNESS,
  }),
  yardBox({
    x: -yardHalfWidth,
    z: -yardHalfDepth,
    width: YARD_FENCE_THICKNESS,
    depth: CLINIC_YARD_BASE.yardDepth,
  }),
  yardBox({
    x: yardHalfWidth - YARD_FENCE_THICKNESS,
    z: -yardHalfDepth,
    width: YARD_FENCE_THICKNESS,
    depth: CLINIC_YARD_BASE.yardDepth,
  }),
  // South (front) fence, split by the ambulance gate (x -30..-22) and the visitor gate (x 0..8).
  yardBox({
    x: -yardHalfWidth,
    z: yardHalfDepth - YARD_FENCE_THICKNESS,
    width: 4,
    depth: YARD_FENCE_THICKNESS,
  }),
  yardBox({
    x: -22,
    z: yardHalfDepth - YARD_FENCE_THICKNESS,
    width: 22,
    depth: YARD_FENCE_THICKNESS,
  }),
  yardBox({
    x: 8,
    z: yardHalfDepth - YARD_FENCE_THICKNESS,
    width: 26,
    depth: YARD_FENCE_THICKNESS,
  }),
];

/** Footprints of the yard's vehicles, posts, trees and bins, so the character walks around them. */
const YARD_SOLIDS_BASE: readonly ClinicRect[] = [
  // Ambulance, centred on its position.
  {
    x: CLINIC_YARD_BASE.ambulance[0] - 1.2,
    z: CLINIC_YARD_BASE.ambulance[1] - 2.6,
    width: 2.4,
    depth: 5.2,
  },
  // Water tower legs and tank.
  {
    x: CLINIC_YARD_BASE.waterTower[0] - 2.2,
    z: CLINIC_YARD_BASE.waterTower[1] - 2.2,
    width: 4.4,
    depth: 4.4,
  },
  // Security post.
  {
    x: CLINIC_YARD_BASE.securityPost[0] - 2.35,
    z: CLINIC_YARD_BASE.securityPost[1] - 2.35,
    width: 4.7,
    depth: 4.7,
  },
  // Small store block by the water tower.
  { x: 29 - 1.05, z: -13 - 0.85, width: 2.1, depth: 1.7 },
  // Trees: trunk and canopy radius scale with the drawn scale.
  { x: -29 - 1.4, z: -17 - 1.4, width: 2.8, depth: 2.8 },
  { x: 30 - 1.3, z: 17 - 1.3, width: 2.6, depth: 2.6 },
  { x: -29 - 1.1, z: 15 - 1.1, width: 2.2, depth: 2.2 },
  { x: 17 - 1, z: -25 - 1, width: 2, depth: 2 },
  // Clinic sign posts. The board is overhead, so only the two posts block walking.
  {
    x: CLINIC_SIGN.x - CLINIC_SIGN.halfWidth - 0.15,
    z: CLINIC_SIGN.z - 0.15,
    width: 0.3,
    depth: 0.3,
  },
  {
    x: CLINIC_SIGN.x + CLINIC_SIGN.halfWidth - 0.15,
    z: CLINIC_SIGN.z - 0.15,
    width: 0.3,
    depth: 0.3,
  },
  // Forecourt benches and planters, matching the scene.
  { x: -3.5 - 1.1, z: 20 - 0.3, width: 2.2, depth: 0.6 },
  { x: 11.5 - 1.1, z: 20 - 0.3, width: 2.2, depth: 0.6 },
  { x: -6.5 - 0.7, z: 17 - 0.4, width: 1.4, depth: 0.8 },
  { x: 14.5 - 0.7, z: 17 - 0.4, width: 1.4, depth: 0.8 },
];

export const CLINIC_YARD_SOLIDS: readonly ClinicRect[] = YARD_SOLIDS_BASE.map(yardBox);

/**
 * A yard gate opens while the player or an NPC is within `radius` layout metres of it. Positions are
 * layout metres, the same space as the walking grid.
 */
export function clinicGateOpen(
  gate: ClinicPoint,
  actors: readonly ClinicPoint[],
  radius = 4,
): boolean {
  return actors.some(([x, z]) => Math.hypot(x - gate[0], z - gate[1]) <= radius);
}

export function clinicRoomAt(x: number, z: number) {
  return CLINIC_ROOMS.find(
    (room) => x >= room.x && x < room.x + room.width && z >= room.z && z < room.z + room.depth,
  );
}
