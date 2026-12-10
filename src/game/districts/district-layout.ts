// Compact playable districts (300-600 m square). Every value is in metres from the district
// centre, so a scene, its colliders and its tests share one coordinate system.

export const DISTRICT_SLUGS = [
  "olaiya-junction",
  "oke-fia",
  "old-garage",
  "oja-oba",
  "ogo-oluwa",
  "abere-ring-road",
  "ota-efun-testing-ground",
  "riverside",
  "isale-aro",
  "oke-baale",
] as const;

export type DistrictSlug = (typeof DISTRICT_SLUGS)[number];

export const DISTRICT_MIN_SIZE_M = 300;
export const DISTRICT_MAX_SIZE_M = 600;

export interface DistrictRect {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface DistrictRoad {
  id: string;
  name?: string;
  axis: "horizontal" | "vertical";
  /** Centre line: z for horizontal roads, x for vertical roads. */
  offsetM: number;
  widthM: number;
  kind: "arterial" | "street";
  /** Clockwise rotation from the road axis, in radians. Zero preserves legacy layouts. */
  angleRad?: number;
}

export interface DistrictPlace extends DistrictRect {
  /**
   * x/z/w/d are the compact district-overview footprint only. They size the exterior marker
   * and overview building shell; they must never be reused to scale an entered venue interior.
   * Venue interiors own their full-scale geometry in their respective scene components.
   */
  id: string;
  label: string;
  kind: "landmark" | "shop" | "kiosk";
  /** Road point in front of the place, where a player stands to use it. */
  access: { x: number; z: number };
}

export interface DistrictDoor extends DistrictRect {
  id: string;
  label: string;
  /** Scene transition target: a building interior or another district. */
  to: string;
}

export interface DistrictExit {
  id: string;
  edge: "north" | "south" | "east" | "west";
  toDistrict: DistrictSlug;
  /** Position along the edge: x for north/south exits, z for east/west exits. */
  offsetM: number;
}

/** Building archetypes: a 2-3 storey corner commercial block, or a single-storey compound. */
export type LotArchetype = "corner-block" | "compound";

export interface DistrictLot extends DistrictRect {
  archetype: LotArchetype;
}

/**
 * Fenced compound yard (tree cluster inside), a row of open-front kiosks by the road, or a spare
 * patch: a market stall pitch, a parking bay strip, or a shrub bed.
 */
export interface DistrictYard extends DistrictRect {
  kind: "yard" | "kiosk-row" | "market" | "parking" | "shrub" | "grass";
}

export interface DistrictLayout {
  slug: DistrictSlug;
  name: string;
  sizeM: number;
  roads: readonly DistrictRoad[];
  places: readonly DistrictPlace[];
  doors: readonly DistrictDoor[];
  exits: readonly DistrictExit[];
  lots: readonly DistrictLot[];
  yards: readonly DistrictYard[];
  trees: readonly { x: number; z: number }[];
}

export function overlaps(a: DistrictRect, b: DistrictRect, pad = 0): boolean {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 + pad && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + pad;
}

/** Shared local frame for road rendering, placement and collision geometry. */
export function roadFrame(road: DistrictRoad) {
  const yaw = (road.axis === "horizontal" ? 0 : -Math.PI / 2) - (road.angleRad ?? 0);
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return {
    yaw,
    center: { x: sin * road.offsetM, z: cos * road.offsetM },
    point(alongM: number, lateralM = 0) {
      return {
        x: sin * road.offsetM + alongM * cos + lateralM * sin,
        z: cos * road.offsetM - alongM * sin + lateralM * cos,
      };
    },
  };
}

/** Conservative world-axis bounds for a full-district road rectangle. */
export function roadRect(road: DistrictRoad, sizeM: number): DistrictRect {
  const frame = roadFrame(road);
  const halfLength = sizeM / 2;
  const halfWidth = road.widthM / 2;
  return {
    ...frame.center,
    w: 2 * (Math.abs(Math.cos(frame.yaw)) * halfLength + Math.abs(Math.sin(frame.yaw)) * halfWidth),
    d: 2 * (Math.abs(Math.sin(frame.yaw)) * halfLength + Math.abs(Math.cos(frame.yaw)) * halfWidth),
  };
}

/** True when every corner of the rotated road corridor remains inside its district. */
export function roadWithinDistrict(road: DistrictRoad, sizeM: number): boolean {
  const frame = roadFrame(road);
  const halfLength = sizeM / 2;
  const halfWidth = road.widthM / 2;
  return [-halfLength, halfLength].every((along) =>
    [-halfWidth, halfWidth].every((lateral) => {
      const point = frame.point(along, lateral);
      return Math.abs(point.x) <= sizeM / 2 && Math.abs(point.z) <= sizeM / 2;
    }),
  );
}

/** Exact oriented-rectangle overlap between a road corridor and an axis-aligned footprint. */
export function roadOverlapsRect(
  road: DistrictRoad,
  sizeM: number,
  rect: DistrictRect,
  pad = 0,
): boolean {
  const frame = roadFrame(road);
  const dx = rect.x - frame.center.x;
  const dz = rect.z - frame.center.z;
  const along = dx * Math.cos(frame.yaw) - dz * Math.sin(frame.yaw);
  const lateral = dx * Math.sin(frame.yaw) + dz * Math.cos(frame.yaw);
  const halfLength = sizeM / 2;
  const halfWidth = road.widthM / 2 + pad;
  const rectHalfAlong = Math.abs(Math.cos(frame.yaw)) * rect.w / 2 +
    Math.abs(Math.sin(frame.yaw)) * rect.d / 2;
  const rectHalfLateral = Math.abs(Math.sin(frame.yaw)) * rect.w / 2 +
    Math.abs(Math.cos(frame.yaw)) * rect.d / 2;
  const roadHalfX = Math.abs(Math.cos(frame.yaw)) * halfLength +
    Math.abs(Math.sin(frame.yaw)) * halfWidth;
  const roadHalfZ = Math.abs(Math.sin(frame.yaw)) * halfLength +
    Math.abs(Math.cos(frame.yaw)) * halfWidth;
  return Math.abs(along) <= halfLength + rectHalfAlong + pad &&
    Math.abs(lateral) <= halfWidth + rectHalfLateral &&
    Math.abs(dx) <= roadHalfX + rect.w / 2 + pad &&
    Math.abs(dz) <= roadHalfZ + rect.d / 2 + pad;
}

export function pointOnRoad(
  road: DistrictRoad,
  sizeM: number,
  point: { x: number; z: number },
): boolean {
  const frame = roadFrame(road);
  const dx = point.x - frame.center.x;
  const dz = point.z - frame.center.z;
  const along = dx * Math.cos(frame.yaw) - dz * Math.sin(frame.yaw);
  const lateral = dx * Math.sin(frame.yaw) + dz * Math.cos(frame.yaw);
  return Math.abs(along) <= sizeM / 2 && Math.abs(lateral) <= road.widthM / 2;
}

export function insideDistrict(rect: DistrictRect, sizeM: number, margin = 0): boolean {
  const half = sizeM / 2 - margin;
  return Math.abs(rect.x) + rect.w / 2 <= half && Math.abs(rect.z) + rect.d / 2 <= half;
}

interface Blocker {
  rect: DistrictRect;
  pad: number;
  road?: DistrictRoad;
}

function blockerOverlaps(rect: DistrictRect, blocker: Blocker, sizeM: number): boolean {
  return blocker.road
    ? roadOverlapsRect(blocker.road, sizeM, rect, blocker.pad)
    : overlaps(rect, blocker.rect, blocker.pad);
}

function blockersFor(
  sizeM: number,
  roads: readonly DistrictRoad[],
  places: readonly DistrictPlace[],
  doors: readonly DistrictDoor[],
): Blocker[] {
  return [
    ...roads.map((road) => ({ rect: roadRect(road, sizeM), pad: 4, road })),
    ...places.map((place) => ({ rect: place, pad: 4 })),
    ...doors.map((door) => ({ rect: door, pad: 4 })),
  ];
}

function yardSlot(x: number, z: number, span: number, stride: number): boolean {
  const i = Math.round((x + span) / stride);
  const j = Math.round((z + span) / stride);
  return (i + j) % 3 === 0;
}

/** Residential and corner-block lots on a grid, kept clear of roads, places and doors. */
export function fillLots(
  sizeM: number,
  roads: readonly DistrictRoad[],
  places: readonly DistrictPlace[],
  doors: readonly DistrictDoor[],
  stride = 34,
  lotW = 22,
  lotD = 16,
  commercialRadius = 90,
): DistrictLot[] {
  const lots: DistrictLot[] = [];
  const blockers = blockersFor(sizeM, roads, places, doors);
  const span = sizeM / 2 - 12;
  for (let z = -span; z <= span; z += stride) {
    for (let x = -span; x <= span; x += stride) {
      // Every third cell is left open for a fenced yard (see fillYards).
      if (yardSlot(x, z, span, stride)) continue;
      const lot = { x, z, w: lotW, d: lotD };
      if (!insideDistrict(lot, sizeM, 8)) continue;
      if (blockers.some((b) => blockerOverlaps(lot, b, sizeM))) continue;
      if (lots.some((other) => overlaps(lot, other, 4))) continue;
      // Corner blocks sit within 90 m of the junction and off the road axes.
      const nearJunction = Math.abs(x) <= commercialRadius && Math.abs(z) <= commercialRadius;
      lots.push({
        ...lot,
        archetype:
          nearJunction && Math.abs(x) >= 20 && Math.abs(z) >= 20 ? "corner-block" : "compound",
      });
    }
  }
  return lots;
}

/** Deterministic pseudo-random value in [0, 1) from a position, so layouts never change between runs. */
function positionHash(x: number, z: number): number {
  const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

const SPARE_KINDS = [
  { kind: "market", w: 14, d: 10 },
  { kind: "parking", w: 14, d: 7 },
  { kind: "shrub", w: 9, d: 9 },
] as const;

/**
 * Spare ground: market stall pitches, parking bays, shrub beds and planter beds placed wherever
 * no lot, yard, road or place already uses the ground. Passes run from coarse to fine, so large
 * features claim open cells first and small planters fill the narrow strips left over.
 */
export function fillSpares(
  sizeM: number,
  roads: readonly DistrictRoad[],
  places: readonly DistrictPlace[],
  doors: readonly DistrictDoor[],
  lots: readonly DistrictLot[],
  yards: readonly DistrictYard[],
  stride = 34,
): DistrictYard[] {
  const spares: DistrictYard[] = [];
  const fixed: Blocker[] = blockersFor(sizeM, roads, places, doors);
  const buildings: DistrictRect[] = [...lots, ...yards];
  // `tight` scales the clearance kept from lots and yards; roads, places and doors keep full pads.
  const fits = (rect: DistrictRect, tight: number) =>
    insideDistrict(rect, sizeM, 1) &&
    fixed.every((b) => !blockerOverlaps(rect, b, sizeM)) &&
    buildings.every((b) => !overlaps(rect, b, 1 * tight)) &&
    spares.every((other) => !overlaps(rect, other, 0.5 * tight));
  const span = sizeM / 2 - 4;
  // `density` keeps only that share of candidate cells, chosen by a position hash, so beds never
  // form a perfectly regular grid and some strips stay open as pedestrian paths.
  type Pass = [
    number,
    number,
    number,
    readonly { kind: DistrictYard["kind"]; w: number; d: number }[],
  ];
  const passes: Pass[] = [
    [stride, 1, 1, SPARE_KINDS],
    // Second pass: small shrub beds on a finer grid to use the gaps the first pass leaves.
    [stride / 2, 1, 1, [{ kind: "shrub", w: 7, d: 7 }]],
    // Third pass: irregular grass patches for the narrow strips beside yards and walls. About
    // half the candidate cells take one, so sandy yards stay open as intended.
    [4, 0.5, 0.75, [{ kind: "grass", w: 4, d: 4 }]],
  ];
  for (const [step, tight, density, kinds] of passes) {
    for (let z = -span; z <= span; z += step) {
      for (let x = -span; x <= span; x += step) {
        const i = Math.round((x + span) / step);
        const j = Math.round((z + span) / step);
        if (positionHash(x, z) >= density) continue;
        // Start from a different kind in each cell so neighbouring spares vary.
        for (let k = 0; k < kinds.length; k += 1) {
          const spec = kinds[(i + j + k) % kinds.length]!;
          const rect = { x, z, w: spec.w, d: spec.d };
          if (fits(rect, tight)) {
            spares.push({ ...rect, kind: spec.kind });
            break;
          }
        }
      }
    }
  }
  return spares;
}

/** Fenced yards (room for a tree cluster) and kiosk rows, filling the gaps between lots. */
export function fillYards(
  sizeM: number,
  roads: readonly DistrictRoad[],
  places: readonly DistrictPlace[],
  doors: readonly DistrictDoor[],
  lots: readonly DistrictLot[],
  stride = 34,
): DistrictYard[] {
  const yards: DistrictYard[] = [];
  const blockers: Blocker[] = [
    ...blockersFor(sizeM, roads, places, doors),
    ...lots.map((lot) => ({ rect: lot, pad: 3 })),
  ];
  // Kiosk rows sit in the strip between a road and its lots, so they use tighter clearances.
  const free = (rect: DistrictRect, tight: boolean) =>
    insideDistrict(rect, sizeM, 8) &&
    blockers.every((b) => !blockerOverlaps(rect, { ...b, pad: tight ? Math.min(b.pad, 0.5) : b.pad }, sizeM)) &&
    roads.every((road) => !roadOverlapsRect(road, sizeM, rect, tight ? 0.5 : 3)) &&
    yards.every((other) => !overlaps(rect, other, 3));
  const span = sizeM / 2 - 12;
  for (let z = -span; z <= span; z += stride) {
    for (let x = -span; x <= span; x += stride) {
      if (!yardSlot(x, z, span, stride)) continue;
      const yard = { x, z, w: 20, d: 14 };
      if (free(yard, false)) yards.push({ ...yard, kind: "yard" });
    }
  }
  // Kiosk rows: short open-front strips set just off each road edge.
  for (const road of roads) {
    if (Math.abs(road.angleRad ?? 0) > 1e-6) continue;
    for (const sign of [-1, 1]) {
      const edge = road.offsetM + sign * (road.widthM / 2 + 2.5);
      for (let s = -span; s <= span; s += 30) {
        const row =
          road.axis === "horizontal"
            ? { x: s, z: edge, w: 14, d: 3 }
            : { x: edge, z: s, w: 3, d: 14 };
        if (free(row, true)) yards.push({ ...row, kind: "kiosk-row" });
      }
    }
  }
  return yards;
}

/** Trees: two inside each fenced yard (a cluster), plus a loose grid of free-standing trees. */
export function scatterTrees(
  sizeM: number,
  roads: readonly DistrictRoad[],
  rects: readonly DistrictRect[],
  yards: readonly DistrictYard[] = [],
  stride = 19,
  limit = 40,
): { x: number; z: number }[] {
  const trees: { x: number; z: number }[] = [];
  for (const yard of yards) {
    if (yard.kind !== "yard") continue;
    trees.push(
      { x: yard.x - yard.w / 4, z: yard.z - yard.d / 4 },
      { x: yard.x + yard.w / 4, z: yard.z + yard.d / 4 },
    );
  }
  const span = sizeM / 2 - 6;
  for (let z = -span; z <= span && trees.length < limit + yards.length * 2; z += stride) {
    for (let x0 = -span; x0 <= span && trees.length < limit + yards.length * 2; x0 += stride) {
      // Thin and jitter the grid so trees do not stand in perfect rows.
      if (positionHash(x0, z) < 0.4) continue;
      const x = x0 + (positionHash(z, x0) - 0.5) * stride * 0.6;
      const tree = { x, z: z + (positionHash(x0 + 7, z) - 0.5) * stride * 0.6, w: 2, d: 2 };
      if (roads.some((road) => roadOverlapsRect(road, sizeM, tree, 3))) continue;
      if (rects.some((rect) => overlaps(tree, rect, 2))) continue;
      if (trees.some((t) => Math.abs(t.x - tree.x) < 4 && Math.abs(t.z - tree.z) < 4)) continue;
      trees.push({ x: tree.x, z: tree.z });
    }
  }
  return trees;
}
