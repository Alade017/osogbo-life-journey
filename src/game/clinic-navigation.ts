import {
  CLINIC_BUILDING,
  CLINIC_CORRIDORS,
  CLINIC_EXTERIOR,
  CLINIC_ROOMS,
  CLINIC_SOLIDS,
  CLINIC_WALLS,
  CLINIC_YARD_FENCE,
  CLINIC_YARD_SOLIDS,
  CLINIC_SPAWN,
  CLINIC_ROOM_APPROACH,
  CLINIC_STABLE_APPROACH,
  type ClinicPoint,
  type ClinicRect,
} from "./community-clinic-layout";

export type { ClinicPoint } from "./community-clinic-layout";
export { CLINIC_SPAWN, CLINIC_ROOM_APPROACH, CLINIC_STABLE_APPROACH };

const RADIUS = 0.38;

const inside = (point: ClinicPoint, rect: ClinicRect, margin = 0) =>
  point[0] >= rect.x + margin &&
  point[0] <= rect.x + rect.width - margin &&
  point[1] >= rect.z + margin &&
  point[1] <= rect.z + rect.depth - margin;

function insideDoorThreshold(point: ClinicPoint, room: (typeof CLINIC_ROOMS)[number]) {
  const { side, center, width } = room.door;
  const alongWall =
    side === "north" || side === "south"
      ? Math.abs(point[0] - center[0])
      : Math.abs(point[1] - center[1]);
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

/** Grounds around the clinic: inside the yard fence, clear of its obstacles and the building walls. */
function canWalkYard(point: ClinicPoint) {
  const halfWidth = CLINIC_EXTERIOR.yardWidth / 2;
  const halfDepth = CLINIC_EXTERIOR.yardDepth / 2;
  if (
    point[0] < -halfWidth + RADIUS ||
    point[0] > halfWidth - RADIUS ||
    point[1] < -halfDepth + RADIUS ||
    point[1] > halfDepth - RADIUS
  )
    return false;
  if (CLINIC_YARD_FENCE.some((rect) => inside(point, rect, -RADIUS))) return false;
  if (CLINIC_YARD_SOLIDS.some((rect) => inside(point, rect, -RADIUS))) return false;
  // The building walls are walkable only at the door gap, so the entrance joins the yard.
  return !CLINIC_WALLS.some((wall) => inside(point, wall, -RADIUS));
}

export function canWalkClinic(point: ClinicPoint) {
  if (!point.every(Number.isFinite)) return false;
  if (
    point[0] < -CLINIC_BUILDING.width / 2 + RADIUS ||
    point[0] > CLINIC_BUILDING.width / 2 - RADIUS ||
    point[1] < -CLINIC_BUILDING.depth / 2 + RADIUS ||
    point[1] > CLINIC_BUILDING.depth / 2 - RADIUS
  )
    return canWalkYard(point);

  if (CLINIC_SOLIDS.some((rect) => inside(point, rect, -RADIUS))) return false;
  if (CLINIC_WALLS.some((wall) => inside(point, wall, -RADIUS))) return false;
  if (CLINIC_CORRIDORS.some((corridor) => inside(point, corridor))) return true;

  return CLINIC_ROOMS.some(
    (room) => inside(point, room, RADIUS) || insideDoorThreshold(point, room),
  );
}

/** True when a point is on the grounds outside the clinic walls. Running is only allowed there. */
export function isClinicOutside(point: ClinicPoint) {
  return (
    point.every(Number.isFinite) &&
    (Math.abs(point[0]) > CLINIC_BUILDING.width / 2 ||
      Math.abs(point[1]) > CLINIC_BUILDING.depth / 2)
  );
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
