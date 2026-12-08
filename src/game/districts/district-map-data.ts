import townData from "@/data/osogbo-town.json";
import { districtRegistration, districtMapId } from "./district-registry";
import type { DistrictSlug } from "./district-layout";

export type DistrictPoint = Readonly<{ x: number; z: number }>;
export type DistrictMapFrame = Readonly<{
  center: DistrictPoint;
  mapUnitsPerMetre: number;
}>;

/** Metadata only: map positions are not physical building footprints. */
export function districtLandmarks(slug: DistrictSlug) {
  return townData.landmarks.filter((landmark) => landmark.districtId === districtMapId(slug));
}

/** Explicit uniform scale preserves road and vehicle proportions.
 * A reviewed physical scale must be supplied by the world layout owner.
 */
export function districtMapFrame(slug: DistrictSlug, mapUnitsPerMetre: number): DistrictMapFrame {
  if (!Number.isFinite(mapUnitsPerMetre) || mapUnitsPerMetre <= 0) {
    throw new RangeError("Invalid district map scale");
  }
  const shape = districtRegistration(slug).mapShape;
  if (shape.length < 3 || shape.some((p) => p.length !== 2 || !p.every(Number.isFinite))) {
    throw new Error("Invalid district map boundary");
  }
  const xs = shape.map((p) => p[0]!);
  const zs = shape.map((p) => p[1]!);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minZ = Math.min(...zs), maxZ = Math.max(...zs);
  if (maxX <= minX || maxZ <= minZ) throw new Error("Degenerate district map boundary");
  return { center: { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 }, mapUnitsPerMetre };
}

function validateTransform(point: DistrictPoint, frame: DistrictMapFrame) {
  if (![point.x, point.z, frame.center.x, frame.center.z, frame.mapUnitsPerMetre].every(Number.isFinite)
      || frame.mapUnitsPerMetre <= 0) throw new RangeError("Invalid district coordinate transform");
}

export function mapToDistrictMetres(point: DistrictPoint, frame: DistrictMapFrame): DistrictPoint {
  validateTransform(point, frame);
  return {
    x: (point.x - frame.center.x) / frame.mapUnitsPerMetre,
    z: (point.z - frame.center.z) / frame.mapUnitsPerMetre,
  };
}

export function districtMetresToMap(point: DistrictPoint, frame: DistrictMapFrame): DistrictPoint {
  validateTransform(point, frame);
  return {
    x: frame.center.x + point.x * frame.mapUnitsPerMetre,
    z: frame.center.z + point.z * frame.mapUnitsPerMetre,
  };
}
