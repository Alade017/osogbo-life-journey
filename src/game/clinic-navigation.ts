import {
  CLINIC_BUILDING,
  CLINIC_EXTERIOR,
  CLINIC_SOLIDS,
  CLINIC_WALLS,
  CLINIC_YARD_FENCE,
  CLINIC_YARD_SOLIDS,
  CLINIC_SPAWN,
  CLINIC_ROOM_APPROACH,
  CLINIC_STABLE_APPROACH,
  CLINIC_STREET,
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

const STREET_RECT = {
  x: -CLINIC_STREET.halfWidth,
  z: CLINIC_STREET.nearZ,
  width: CLINIC_STREET.halfWidth * 2,
  depth: CLINIC_STREET.farZ - CLINIC_STREET.nearZ,
} as const;

/**
 * Grounds around the clinic: inside the yard fence, clear of its obstacles and the building walls.
 * Outside the fence only the street band in front of the visitor gate is open, so players can leave
 * the compound onto the road and pavement.
 */
function canWalkYard(point: ClinicPoint) {
  const halfWidth = CLINIC_EXTERIOR.yardWidth / 2;
  const halfDepth = CLINIC_EXTERIOR.yardDepth / 2;
  const insideYard = !(
    point[0] < -halfWidth + RADIUS ||
    point[0] > halfWidth - RADIUS ||
    point[1] < -halfDepth + RADIUS ||
    point[1] > halfDepth - RADIUS
  );
  if (!insideYard) {
    if (!inside(point, STREET_RECT, RADIUS)) return false;
    if (parkedVehicle && inside(point, parkedVehicle, -RADIUS)) return false;
    return !CLINIC_YARD_SOLIDS.some((rect) => inside(point, rect, -RADIUS));
  }
  if (CLINIC_YARD_FENCE.some((rect) => inside(point, rect, -RADIUS))) return false;
  if (CLINIC_YARD_SOLIDS.some((rect) => inside(point, rect, -RADIUS))) return false;
  // The building walls are walkable only at the door gap, so the entrance joins the yard.
  return !CLINIC_WALLS.some((wall) => inside(point, wall, -RADIUS));
}

/** The ambulance parked at a road spot during an accident. Players walk around it while it is there. */
let parkedVehicle: ClinicRect | null = null;
export function setClinicParkedVehicle(rect: ClinicRect | null) {
  parkedVehicle = rect;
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

  // Interior partitions are gone, so the floor is open except for furniture and the outer walls.
  if (CLINIC_SOLIDS.some((rect) => inside(point, rect, -RADIUS))) return false;
  if (CLINIC_WALLS.some((wall) => inside(point, wall, -RADIUS))) return false;
  return true;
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
