import type { HousePlacement, HouseSlot } from "@/components/game/housing/HouseRoomScene";
import { HOUSE_BLUEPRINTS, isBlueprintHomeType } from "@/components/game/housing/house-blueprints";
import {
  housePartitionSegmentsForFloor,
  houseSlotPosition,
  roomPercentToPosition,
  houseRearDoorCenter,
  houseStairs,
  stairTraversalPath,
  HOUSE_STAIR_RISE,
  type HouseStairs,
} from "@/components/game/housing/house-room-contract";
export type RoomPoint = [number, number, number];
export type RoomObstacle = { x: number; z: number; w: number; d: number; wall?: boolean };

const HOUSE_FURNITURE_FOOTPRINTS: Record<string, readonly [number, number]> = {
  // Measured from the procedural FurnitureFallback geometry in HouseRoom3D.tsx.
  // WORLD_SCALE.furniture is 1.0. Values are [X width, Z depth] in simulation metres.
  bed: [1.176, 2.02275],
  "three-seater-sofa": [2.28, 0.64],
  sofa: [1.38, 0.64],
  seat: [1.38, 0.64],
  wardrobe: [0.98, 0.5],
  "bedside-table": [0.62, 0.52],
  "side-table": [0.62, 0.52],
  "coffee-table": [1.05, 0.65],
  "dining-table": [1, 1],
  "dining-chair": [0.42, 0.42],
  "tv-stand": [1, 0.36],
  television: [1, 0.36],
  // Desk depth plus the integrated chair extending toward local +Z.
  computer: [0.98, 1.29],
  stove: [0.72, 0.56],
  "cooking-pot": [0.72, 0.6],
  pot: [0.72, 0.6],
  toilet: [0.52, 0.64],
  shower: [0.9, 0.74],
  plant: [0.32, 0.32],
  light: [0.48, 0.48],
  lamp: [0.4, 0.4],
  drawer: [0.9, 0.524],
  fridge: [0.62, 0.66],
  microwave: [0.5, 0.38],
  "deep-freezer": [0.9, 0.62],
  "plate-hanger": [0.44, 0.44],
  rug: [1.4, 1],
  ottoman: [0.5, 0.5],
  "shoe-rack": [0.7, 0.3],
  "welcome-mat": [0.8, 0.45],
  treadmill: [0.7, 1.5],
  dumbbells: [0.54, 0.64],
  "multi-gym-machine": [1, 0.8],
  "yoga-mat": [0.6, 1.4],
  "dumbbell-rack": [0.9, 0.4],
  "full-length-gym-mirror": [0.7, 0.05],
  "gym-bag": [0.45, 0.25],
  "wall-art": [0.76, 0.05],
  "wall-art-canvas": [0.84, 0.04],
  "wall-art-mirror": [0.7, 0.05],
};
const HOUSE_FURNITURE_PROFILE_KEYS = Object.keys(HOUSE_FURNITURE_FOOTPRINTS).sort(
  (left, right) => right.length - left.length,
);

/** Maximum time allowed for the scripted walk from the doorway into the home. */
export const HOME_ENTRY_WALK_TIMEOUT_MS = 12_000;

/**
 * Run the entry walk with a bounded recovery path. A stalled/cancelled animation must
 * never leave the global transition veil active indefinitely or strand the actor outside.
 */
export async function runHomeEntryWalk({
  path,
  walk,
  cancel,
  place,
  fallback,
  timeoutMs = HOME_ENTRY_WALK_TIMEOUT_MS,
}: {
  path: RoomPoint[];
  walk: (path: RoomPoint[]) => Promise<boolean>;
  cancel: () => void;
  place: (point: RoomPoint) => void;
  fallback: RoomPoint;
  timeoutMs?: number;
}): Promise<boolean> {
  let timedOut = false;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const timeoutResult = new Promise<boolean>((resolve) => {
    timeout = setTimeout(() => {
      timedOut = true;
      cancel();
      place(fallback);
      resolve(false);
    }, timeoutMs);
  });

  try {
    const arrived = await Promise.race([walk(path), timeoutResult]);
    if (!arrived && !timedOut) place(fallback);
    return arrived;
  } finally {
    if (timeout !== undefined) clearTimeout(timeout);
  }
}

/** Keep the raised stair animation on the ground-floor scene, then land on a flat floor. */
export async function runHouseStairTransition({
  stairs,
  fromFloor,
  approach,
  walk,
  setFloor,
  place,
}: {
  stairs: HouseStairs;
  fromFloor: 0 | 1;
  approach: (point: RoomPoint) => Promise<boolean>;
  walk: (path: RoomPoint[]) => Promise<boolean>;
  setFloor: (floor: 0 | 1) => void;
  place: (point: RoomPoint) => void;
}): Promise<boolean> {
  const up = fromFloor === 0,
    from = up ? stairs.bottom : stairs.top;
  if (!(await approach([from[0], 0.06, from[1]]))) return false;
  if (!up) {
    setFloor(0);
    place([stairs.top[0], 0.06 + HOUSE_STAIR_RISE, stairs.top[1]]);
  }
  if (!(await walk(stairTraversalPath(stairs, up)))) {
    setFloor(0);
    place([stairs.bottom[0], 0.06, stairs.bottom[1]]);
    return false;
  }
  const landing = up ? stairs.top : stairs.bottom;
  setFloor(up ? 1 : 0);
  place([landing[0], 0.06, landing[1]]);
  return true;
}
export function placementPoint(
  item: HousePlacement,
  slots: HouseSlot[],
  width: number,
  depth: number,
): RoomPoint {
  if (item.x !== undefined && item.y !== undefined)
    return roomPercentToPosition(item.x, item.y, width, depth);
  const slot = slots.find((s) => s.id === item.slot);
  return slot ? houseSlotPosition(slot, width, depth) : [0, 0.06, 0];
}
export function packagePoint(
  index: number,
  width: number,
  depth: number,
  houseTypeId = "single-room",
  inside = true,
): RoomPoint {
  return [
    (inside ? width * 0.13 : houseRearDoorCenter(houseTypeId, width)) + index * 0.5,
    0.06,
    -depth / 2 + (inside ? 1.35 : 0.2),
  ];
}

/** Identify saved items intersecting a redesigned wall without rewriting any saved positions. */
export function placementsOverlappingWalls(
  type: string,
  width: number,
  depth: number,
  placements: HousePlacement[],
  slots: HouseSlot[],
  floor: 0 | 1 = 0,
): HousePlacement[] {
  const walls = roomObstacles(type, width, depth, [], slots, floor);
  return placements.filter((item) => {
    if (item.art_key.startsWith("wall-art")) return false;
    const furniture = furnitureObstacle(item, slots, width, depth);
    return walls.some(
      (wall) =>
        Math.abs(furniture.x - wall.x) < (furniture.w + wall.w) / 2 &&
        Math.abs(furniture.z - wall.z) < (furniture.d + wall.d) / 2,
    );
  });
}
export function furnitureObstacle(
  p: HousePlacement,
  slots: HouseSlot[],
  width: number,
  depth: number,
): RoomObstacle {
  const point = placementPoint(p, slots, width, depth);
  const key = `${p.art_key} ${p.item_id}`.toLowerCase().replace(/^starter-/, "");
  // These footprints match the procedural fallback meshes; wall decor is excluded from floor collision.
  const profile = HOUSE_FURNITURE_PROFILE_KEYS.find((name) => key.includes(name));
  const [w, d] =
    HOUSE_FURNITURE_FOOTPRINTS[profile ?? ""] ??
    (p.slot_type === "bed" ? HOUSE_FURNITURE_FOOTPRINTS["bed"]! : [0.62, 0.52]);
  const angle = ((p.rotation_deg ?? 0) * Math.PI) / 180;
  const c = Math.abs(Math.cos(angle)),
    s = Math.abs(Math.sin(angle));
  // The computer's integrated chair extends only toward local +Z; centre its
  // collision envelope over the complete desk-and-chair assembly, not the desk.
  const localZOffset = profile === "computer" ? 0.365 : 0;
  return {
    x: point[0] - Math.sin(angle) * localZOffset,
    z: point[2] + Math.cos(angle) * localZOffset,
    w: w! * c + d! * s,
    d: w! * s + d! * c,
  };
}
/** Operating-space envelope; local +Z is the service/access side before rotation. */
export function furnitureOperatingObstacle(
  p: HousePlacement, slots: HouseSlot[], width: number, depth: number,
): RoomObstacle | null {
  const key = `${p.art_key} ${p.item_id}`.toLowerCase().replace(/^starter-/, "");
  const profile = HOUSE_FURNITURE_PROFILE_KEYS.find((name) => key.includes(name)) ?? "";
  // These profiles are based on the rendered interaction-facing geometry:
  // fridge/wardrobe/drawer/stove fronts face local +Z; treadmill needs a
  // clear run-out behind its belt. A chest freezer opens upward, and a
  // dining table is not itself an interaction target, so neither gets a
  // fabricated front service envelope.
  const clearances: Record<string, { depth: number; side: "front" | "back" }> = {
    fridge: { depth: 0.75, side: "front" },
    wardrobe: { depth: 0.65, side: "front" },
    drawer: { depth: 0.6, side: "front" },
    stove: { depth: 0.75, side: "front" },
    // The chair backrest is on local -Z; allow room to pull it away from a table.
    "dining-chair": { depth: 0.75, side: "back" },
    // The seated user operates the machine from the seat on local +Z.
    "multi-gym-machine": { depth: 0.9, side: "front" },
    // Console is at -Z; the user/run-out space is at the opposite end (+Z).
    treadmill: { depth: 1.5, side: "front" },
  };
  const profileClearance = clearances[profile];
  if (!profileClearance) return null;
  const { depth: clearance, side } = profileClearance;
  const body = furnitureObstacle(p, slots, width, depth);
  const angle = ((p.rotation_deg ?? 0) * Math.PI) / 180;
  const direction = side === "front" ? 1 : -1;
  // HouseRoom3D rotates the rendered furniture by -rotation_deg around Y.
  // Local +Z therefore points toward (-sin(angle), cos(angle)) in world space.
  return {
    x: body.x - direction * Math.sin(angle) * clearance / 2,
    z: body.z + direction * Math.cos(angle) * clearance / 2,
    w: body.w + Math.abs(Math.sin(angle)) * clearance,
    d: body.d + Math.abs(Math.cos(angle)) * clearance,
  };
}

/** Return a walk target in the centre of a model-supported operating zone. */
export function furnitureInteractionPoint(
  p: HousePlacement, slots: HouseSlot[], width: number, depth: number,
): RoomPoint {
  const operating = furnitureOperatingObstacle(p, slots, width, depth);
  return operating
    ? [operating.x, 0.06, operating.z]
    : placementPoint(p, slots, width, depth);
}

/**
 * Resolve a seated avatar transform from the actual procedural furniture geometry.
 * Furniture groups rotate by -rotation_deg, so local +Z maps to (-sin(a), cos(a)).
 */
export function furnitureSeatedPose(
  p: HousePlacement, slots: HouseSlot[], width: number, depth: number, characterHeight = 1.7,
): { position: RoomPoint; facing: "north" | "south" | "east" | "west" } | null {
  const key = (p.art_key + " " + p.item_id).toLowerCase().replace(/^starter-/, "");
  const profile = HOUSE_FURNITURE_PROFILE_KEYS.find((name) => key.includes(name)) ?? "";
  // Seat centres/front edge measured from FurnitureFallback in HouseRoom3D.
  // The seated body group is offset by -0.24 * characterHeight and the
  // pelvis root sits at +0.5 * characterHeight: net +0.26 * characterHeight.
  // Derive the actor origin from the actual avatar stature and rendered seat top.
  const pelvisOffset = characterHeight * 0.26;
  const seated = profile === "sofa" || profile === "three-seater-sofa" || profile === "seat"
    ? { localZ: 0.06, rootY: 0.46 - pelvisOffset, face: 1 as const } // cushion top: 0.46m
    : profile === "toilet"
      ? { localZ: 0.1, rootY: 0.465 - pelvisOffset, face: 1 as const } // seat ring top: 0.465m
      : profile === "computer"
        ? { localZ: 0.72, rootY: 0.52 - pelvisOffset, face: -1 as const } // chair seat top: 0.52m
        : null;
  if (!seated) return null;
  const centre = placementPoint(p, slots, width, depth);
  const angle = ((p.rotation_deg ?? 0) * Math.PI) / 180;
  const direction = seated.face;
  const dx = -Math.sin(angle) * direction;
  const dz = Math.cos(angle) * direction;
  const position: RoomPoint = [
    centre[0] - Math.sin(angle) * seated.localZ,
    seated.rootY,
    centre[2] + Math.cos(angle) * seated.localZ,
  ];
  const facing = facingTowardFurniture(position, [position[0] + dx, position[1], position[2] + dz]);
  return { position, facing };
}

/** Choose the avatar's cardinal facing toward a furniture interaction target. */
export function facingTowardFurniture(
  from: RoomPoint,
  target: RoomPoint,
): "north" | "south" | "east" | "west" {
  const dx = target[0] - from[0];
  const dz = target[2] - from[2];
  if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? "east" : "west";
  return dz > 0 ? "south" : "north";
}

/**
 * Interior-side clearance below blueprint windows. The renderer currently places
 * these openings on the left exterior wall, with a 0.9 m sill and 1.15 m glazing.
 * Keep a narrow floor-space strip free for tall items that would cover the glass;
 * low furniture may still sit beneath a window without being rejected.
 */
export function houseWindowClearanceObstacles(
  type: string, width: number, depth: number, floor: 0 | 1 = 0,
): RoomObstacle[] {
  if (!isBlueprintHomeType(type)) return [];
  const blueprint = type === "duplex"
    ? HOUSE_BLUEPRINTS.duplex(width, depth, floor)
    : HOUSE_BLUEPRINTS[type](width, depth);
  const centers = blueprint.windows ?? [];
  const windowWidth = blueprint.windowWidth ?? 0;
  if (centers.length === 0 || windowWidth <= 0) return [];
  return centers.map((z) => ({ x: -width / 2 + 0.42, z, w: 0.72, d: windowWidth + 0.24, wall: true }));
}

/** Tall casework and appliances can obscure the low-sill window glazing. */
export function furnitureBlocksWindow(p: HousePlacement): boolean {
  const key = `${p.art_key} ${p.item_id}`.toLowerCase().replace(/^starter-/, "");
  return /wardrobe|fridge|refrigerator|tall[- ]?cabinet|multi[- ]?gym[- ]?machine/.test(key);
}

/**
 * Keep furniture clear of interior door leaves and their approach zones.
 * Blueprint door coordinates lie on the partition centreline. The reserved
 * rectangle spans 0.9 m on either side of that line plus a 0.15 m jamb buffer.
 * This is used by the arrangement planner only; navigation must still pass
 * through the doorway opening.
 */
export function houseDoorClearanceObstacles(
  type: string, width: number, depth: number, floor: 0 | 1 = 0,
): RoomObstacle[] {
  if (!isBlueprintHomeType(type)) return [];
  const blueprint = type === "duplex"
    ? HOUSE_BLUEPRINTS.duplex(width, depth, floor)
    : HOUSE_BLUEPRINTS[type](width, depth);
  return blueprint.interiorDoors.map((door) => ({
    x: door.x,
    z: door.z,
    w: door.axis === "x" ? door.width + 0.3 : 1.8,
    d: door.axis === "x" ? 1.8 : door.width + 0.3,
    wall: true,
  }));
}

export function roomObstacles(
  type: string,
  width: number,
  depth: number,
  placements: HousePlacement[],
  slots: HouseSlot[],
  floor: 0 | 1 = 0,
): RoomObstacle[] {
  const stairs = houseStairs(type, width, depth);
  return [
    ...(stairs
      ? [
          {
            x: (stairs.x0 + stairs.x1) / 2,
            z: (stairs.z0 + stairs.z1) / 2,
            w: stairs.x1 - stairs.x0,
            d: stairs.z1 - stairs.z0,
            wall: true,
          },
        ]
      : []),
    ...housePartitionSegmentsForFloor(type, width, depth, floor).map((s) => ({
      x: s.position[0],
      z: s.position[2],
      w: s.size[0],
      d: s.size[2],
      wall: true,
    })),
    ...placements
      .filter((p) => !p.art_key.startsWith("wall-art"))
      .map((p) => furnitureObstacle(p, slots, width, depth)),
  ];
}
/** Four-way grid search: diagonal shortcuts cannot clip furniture or doorway corners. */
export function findRoomPath(
  start: RoomPoint,
  target: RoomPoint,
  width: number,
  depth: number,
  obstacles: RoomObstacle[],
  interact = false,
): RoomPoint[] | null {
  if (![...start, ...target, width, depth].every(Number.isFinite)) return null;
  const step = 0.2,
    margin = 0.3,
    cols = Math.floor((width - 2 * margin) / step) + 1,
    rows = Math.floor((depth - 2 * margin) / step) + 1;
  const point = (i: number): RoomPoint => [
    -width / 2 + margin + (i % cols) * step,
    0.06,
    -depth / 2 + margin + Math.floor(i / cols) * step,
  ];
  const blocked = (i: number) => {
    const [x, , z] = point(i);
    return obstacles.some(
      (o) => Math.abs(x - o.x) < o.w / 2 + 0.2 && Math.abs(z - o.z) < o.d / 2 + 0.2,
    );
  };
  const isBlocked = Array.from({ length: cols * rows }, (_, i) => blocked(i));
  // Label each open region. A pocket walled in by furniture is too small to leave, so searching from
  // inside it would fail every time. Such a character is routed from the largest open region instead.
  const region = new Int32Array(cols * rows).fill(-1);
  const regionSize: number[] = [];
  for (let i = 0; i < cols * rows; i++) {
    if (isBlocked[i] || region[i] !== -1) continue;
    const id = regionSize.length;
    let size = 0;
    const stack = [i];
    region[i] = id;
    while (stack.length) {
      const current = stack.pop()!;
      size++;
      const col = current % cols,
        row = Math.floor(current / cols);
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const c = col + dc!,
          r = row + dr!;
        if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
        const next = r * cols + c;
        if (isBlocked[next] || region[next] !== -1) continue;
        region[next] = id;
        stack.push(next);
      }
    }
    regionSize.push(size);
  }
  if (regionSize.length === 0) return null;
  const largestRegion = regionSize.indexOf(Math.max(...regionSize));
  const nearest = (p: RoomPoint, onlyRegion?: number) => {
    let best = -1,
      distance = Infinity;
    for (let i = 0; i < cols * rows; i++) {
      if (isBlocked[i] || (onlyRegion !== undefined && region[i] !== onlyRegion)) continue;
      const q = point(i),
        d = Math.hypot(q[0] - p[0], q[2] - p[2]);
      if (d < distance) {
        best = i;
        distance = d;
      }
    }
    return best;
  };
  // A floor tap in the wall band (inside the room, closer to a wall than the walkway margin) walks to the
  // nearest walkable spot instead of failing: the floor there is walkable, only the grid stops short of it.
  let aim: RoomPoint = target;
  if (!interact && Math.abs(target[0]) <= width / 2 && Math.abs(target[2]) <= depth / 2) {
    const limitX = width / 2 - margin,
      limitZ = depth / 2 - margin;
    aim = [
      Math.max(-limitX, Math.min(limitX, target[0])),
      target[1],
      Math.max(-limitZ, Math.min(limitZ, target[2])),
    ];
  }
  if (!interact && (Math.abs(aim[0]) > width / 2 - margin || Math.abs(aim[2]) > depth / 2 - margin))
    return null;
  // Routes start in the largest open region, because a character walled into a pocket leaves from there.
  // The exception: a target inside the same pocket as the character is reached from inside it.
  const startCell = nearest(start);
  const targetCell = nearest(aim);
  const inSamePocket =
    startCell >= 0 &&
    targetCell >= 0 &&
    region[startCell] === region[targetCell] &&
    region[startCell] !== largestRegion;
  const origin = nearest(start, inSamePocket ? region[startCell] : largestRegion);
  if (origin < 0) return null;
  // Search reachable space first, then choose the nearest reachable interaction spot.
  const queue = [origin],
    parents = new Map<number, number>([[origin, -1]]);
  let cursor = 0;
  while (cursor < queue.length) {
    const current = queue[cursor++]!;
    const col = current % cols,
      row = Math.floor(current / cols);
    for (const [dc, dr] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const c = col + dc!,
        r = row + dr!;
      if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
      const next = r * cols + c;
      if (parents.has(next) || isBlocked[next]) continue;
      parents.set(next, current);
      queue.push(next);
    }
  }
  let end = -1,
    distance = Infinity;
  for (const i of queue) {
    const p = point(i),
      d = Math.hypot(p[0] - aim[0], p[2] - aim[2]);
    if (d >= distance) continue;
    if (
      interact &&
      obstacles.some((o) => {
        if (!o.wall) return false;
        const samples = Math.max(1, Math.ceil(d / 0.04));
        for (let j = 0; j <= samples; j++) {
          const x = p[0] + ((aim[0] - p[0]) * j) / samples;
          const z = p[2] + ((aim[2] - p[2]) * j) / samples;
          if (Math.abs(x - o.x) < o.w / 2 && Math.abs(z - o.z) < o.d / 2) return true;
        }
        return false;
      })
    )
      continue;
    if (d < distance) {
      end = i;
      distance = d;
    }
  }
  if (end < 0 || (!interact && distance > 0.35) || (interact && distance > 1.65)) return null;
  const path: RoomPoint[] = [];
  for (let i = end; i !== -1; i = parents.get(i) ?? -1) path.unshift(point(i));
  // Start positions are maintained on navigable cells. Snap only when a layout change displaced the actor.
  return path;
}
