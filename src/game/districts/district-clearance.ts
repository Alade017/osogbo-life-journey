import type { DistrictLayout } from "./district-layout";
import { solidsFor, type Solid } from "./district-walk";

type Point = Readonly<{ x: number; z: number }>;

/** Conservative swept-circle test using expanded existing solid rectangles.
 * Local only: moving actors and server authority are handled elsewhere.
 */
function intersects(from: Point, to: Point, solid: Solid, radius: number): boolean {
  let lo = 0, hi = 1;
  const axes = [
    [from.x, to.x - from.x, solid.minX - radius, solid.maxX + radius],
    [from.z, to.z - from.z, solid.minZ - radius, solid.maxZ + radius],
  ] as const;
  for (const [start, delta, min, max] of axes) {
    if (delta === 0) {
      if (start < min || start > max) return false;
      continue;
    }
    const a = (min - start) / delta, b = (max - start) / delta;
    lo = Math.max(lo, Math.min(a, b));
    hi = Math.min(hi, Math.max(a, b));
    if (lo > hi) return false;
  }
  return true;
}

export function createDistrictClearance(layout: DistrictLayout, radiusM: number) {
  if (!Number.isFinite(radiusM) || radiusM <= 0 || radiusM >= layout.sizeM / 2) {
    throw new RangeError("Invalid district clearance radius");
  }
  const solids = solidsFor(layout);
  const limit = layout.sizeM / 2 - radiusM;
  const inside = (point: Point) => Number.isFinite(point.x) && Number.isFinite(point.z) &&
    Math.abs(point.x) <= limit && Math.abs(point.z) <= limit;
  return (from: Point, to: Point): boolean =>
    inside(from) && inside(to) && !solids.some((solid) => intersects(from, to, solid, radiusM));
}
