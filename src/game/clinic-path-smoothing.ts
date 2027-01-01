import { canWalkClinic, type ClinicPoint } from "./clinic-navigation";

const SAMPLES = 4;

/**
 * Rounds each corner of a grid path into a short curve, so the player turns smoothly instead of
 * pivoting 90 degrees. A corner is only rounded when every point of its curve is walkable; otherwise
 * the sharp corner is kept, so the curve can never cut through a wall or furniture.
 */
export function smoothClinicPath(path: readonly ClinicPoint[], radius = 0.5): ClinicPoint[] {
  if (path.length < 3) return [...path];
  const out: ClinicPoint[] = [path[0]!];
  for (let i = 1; i < path.length - 1; i++) {
    const prev = path[i - 1]!;
    const corner = path[i]!;
    const next = path[i + 1]!;
    const inLength = Math.hypot(corner[0] - prev[0], corner[1] - prev[1]);
    const outLength = Math.hypot(next[0] - corner[0], next[1] - corner[1]);
    if (inLength === 0 || outLength === 0) continue;
    const a = [(corner[0] - prev[0]) / inLength, (corner[1] - prev[1]) / inLength];
    const b = [(next[0] - corner[0]) / outLength, (next[1] - corner[1]) / outLength];
    // Straight through: nothing to round.
    if (a[0]! * b[0]! + a[1]! * b[1]! > 0.99) {
      out.push(corner);
      continue;
    }
    const d = Math.min(radius, inLength / 2, outLength / 2);
    const start: ClinicPoint = [corner[0] - a[0]! * d, corner[1] - a[1]! * d];
    const end: ClinicPoint = [corner[0] + b[0]! * d, corner[1] + b[1]! * d];
    const curve: ClinicPoint[] = [];
    for (let k = 0; k <= SAMPLES; k++) {
      const t = k / SAMPLES;
      const u = 1 - t;
      curve.push([
        u * u * start[0] + 2 * u * t * corner[0] + t * t * end[0],
        u * u * start[1] + 2 * u * t * corner[1] + t * t * end[1],
      ]);
    }
    if (curve.every((point) => canWalkClinic(point))) {
      out.push(...curve);
    } else {
      out.push(corner);
    }
  }
  out.push(path[path.length - 1]!);
  return out;
}
