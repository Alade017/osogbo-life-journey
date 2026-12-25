import {
  CLINIC_BUILDING,
  CLINIC_CORRIDORS,
  CLINIC_ROOMS,
  CLINIC_SOLIDS,
  CLINIC_SPAWN,
  CLINIC_ROOM_APPROACH,
  type ClinicPoint,
  type ClinicRect,
  type ClinicRoom,
} from "./community-clinic-layout";

export type { ClinicPoint } from "./community-clinic-layout";
export { CLINIC_SPAWN, CLINIC_ROOM_APPROACH };

const RADIUS = 0.38;
const WALL_THICKNESS = CLINIC_BUILDING.wallThickness;

function fullWall(room: ClinicRoom, side: "north" | "south" | "east" | "west"): ClinicRect {
  if (side === "north")
    return { x: room.x, z: room.z - WALL_THICKNESS / 2, width: room.width, depth: WALL_THICKNESS };
  if (side === "south")
    return {
      x: room.x,
      z: room.z + room.depth - WALL_THICKNESS / 2,
      width: room.width,
      depth: WALL_THICKNESS,
    };
  if (side === "west")
    return { x: room.x - WALL_THICKNESS / 2, z: room.z, width: WALL_THICKNESS, depth: room.depth };
  return {
    x: room.x + room.width - WALL_THICKNESS / 2,
    z: room.z,
    width: WALL_THICKNESS,
    depth: room.depth,
  };
}

function roomWallSegments(room: ClinicRoom): ClinicRect[] {
  const { side, center, width } = room.door;
  const gapStart = (side === "north" || side === "south" ? center[0] : center[1]) - width / 2;
  const gapEnd = gapStart + width;
  const walls: ClinicRect[] = [];

  for (const edge of ["north", "south", "east", "west"] as const) {
    if (edge !== side) {
      walls.push(fullWall(room, edge));
      continue;
    }
    if (edge === "north" || edge === "south") {
      const z = edge === "north" ? room.z : room.z + room.depth;
      if (gapStart > room.x)
        walls.push({
          x: room.x,
          z: z - WALL_THICKNESS / 2,
          width: gapStart - room.x,
          depth: WALL_THICKNESS,
        });
      if (gapEnd < room.x + room.width)
        walls.push({
          x: gapEnd,
          z: z - WALL_THICKNESS / 2,
          width: room.x + room.width - gapEnd,
          depth: WALL_THICKNESS,
        });
    } else {
      const x = edge === "west" ? room.x : room.x + room.width;
      if (gapStart > room.z)
        walls.push({
          x: x - WALL_THICKNESS / 2,
          z: room.z,
          width: WALL_THICKNESS,
          depth: gapStart - room.z,
        });
      if (gapEnd < room.z + room.depth)
        walls.push({
          x: x - WALL_THICKNESS / 2,
          z: gapEnd,
          width: WALL_THICKNESS,
          depth: room.z + room.depth - gapEnd,
        });
    }
  }
  return walls;
}

const walls = CLINIC_ROOMS.flatMap(roomWallSegments);

const inside = (point: ClinicPoint, rect: ClinicRect, margin = 0) =>
  point[0] >= rect.x + margin &&
  point[0] <= rect.x + rect.width - margin &&
  point[1] >= rect.z + margin &&
  point[1] <= rect.z + rect.depth - margin;

function insideDoorThreshold(point: ClinicPoint, room: ClinicRoom) {
  const { side, center, width } = room.door;
  const alongWall =
    side === "north" || side === "south" ? Math.abs(point[0] - center[0]) : Math.abs(point[1] - center[1]);
  const wallCoordinate =
    side === "north"
      ? room.z
      : side === "south"
        ? room.z + room.depth
        : side === "west"
          ? room.x
          : room.x + room.width;
  const acrossWall =
    side === "north" || side === "south"
      ? Math.abs(point[1] - wallCoordinate)
      : Math.abs(point[0] - wallCoordinate);
  return alongWall <= width / 2 - RADIUS && acrossWall <= RADIUS + 0.05;
}

export function canWalkClinic(point: ClinicPoint) {
  if (
    !point.every(Number.isFinite) ||
    point[0] < -CLINIC_BUILDING.width / 2 + RADIUS ||
    point[0] > CLINIC_BUILDING.width / 2 - RADIUS ||
    point[1] < -CLINIC_BUILDING.depth / 2 + RADIUS ||
    point[1] > CLINIC_BUILDING.depth / 2 - RADIUS
  )
    return false;

  if (CLINIC_SOLIDS.some((rect) => inside(point, rect, -RADIUS))) return false;
  if (walls.some((wall) => inside(point, wall, -RADIUS))) return false;
  if (CLINIC_CORRIDORS.some((corridor) => inside(point, corridor))) return true;

  for (const room of CLINIC_ROOMS) {
    if (inside(point, room, RADIUS) || insideDoorThreshold(point, room)) return true;
  }
  return false;
}

/** Half-metre four-neighbour BFS; no diagonal corner cutting or through-wall shortcuts. */
export function clinicPath(from: ClinicPoint, to: ClinicPoint): ClinicPoint[] | null {
  const snap = (point: ClinicPoint): ClinicPoint => [
    Math.round(point[0] * 2) / 2,
    Math.round(point[1] * 2) / 2,
  ];
  const start = snap(from);
  const end = snap(to);
  const key = (point: ClinicPoint) => point[0] + "," + point[1];

  if (!canWalkClinic(from) || !canWalkClinic(to) || !canWalkClinic(start) || !canWalkClinic(end))
    return null;

  const segmentClear = (a: ClinicPoint, b: ClinicPoint) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.1));
    return Array.from({ length: steps + 1 }, (_, index) => index / steps).every((t) =>
      canWalkClinic([a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t]),
    );
  };

  if (!segmentClear(from, start) || !segmentClear(end, to)) return null;

  const queue: ClinicPoint[] = [start];
  const parents = new Map<string, ClinicPoint | null>([[key(start), null]]);

  for (let index = 0; index < queue.length; index++) {
    const point = queue[index]!;
    if (key(point) === key(end)) {
      const route: ClinicPoint[] = [];
      for (let at: ClinicPoint | null = point; at; at = parents.get(key(at)) ?? null)
        route.push(at);
      return [from, ...route.reverse(), to];
    }

    for (const [dx, dz] of [
      [0.5, 0],
      [-0.5, 0],
      [0, 0.5],
      [0, -0.5],
    ] as const) {
      const next: ClinicPoint = [point[0] + dx, point[1] + dz];
      if (
        parents.has(key(next)) ||
        !canWalkClinic(next) ||
        !canWalkClinic([(point[0] + next[0]) / 2, (point[1] + next[1]) / 2])
      )
        continue;
      parents.set(key(next), point);
      queue.push(next);
    }
  }
  return null;
}
