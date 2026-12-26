import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const SALON_TAILOR_SLUG = "hair-salon-tailor";
export const SALON_TAILOR_DISTRICT = "oja-oba";
export const SALON_TAILOR_NAME = "Hair Salon & Tailor";
export type SalonTailorArea = "forecourt" | "studio";
export type StudioPoint = [number, number, number];

type Fixture = { x: number; z: number; width: number; depth: number };
type Stop = { id: string; label: string; point: WalkPoint; detail: string };

export const salonTailor = {
  width: 25,
  leftDepth: 16,
  rightDepth: 12.5,
  lotWidth: 33,
  forecourtDepth: 11,
  entranceWidth: 3.8,
  spawn: [0, 9] as WalkPoint,
  outsideDoor: [0, 1] as WalkPoint,
  insideDoor: [0, -1] as WalkPoint,
  reception: { x: 0, z: -3.72, width: 3.78, depth: 2.45 },
  fitting: { x: -8.5, z: -12.75, width: 4.1, depth: 3.65 },
  fittingFixtures: [
    { x: -8.5, z: -14.15, width: 3.5, depth: 0.3 },
    { x: -7.15, z: -12.1, width: 0.74, depth: 0.62 },
    { x: -9.78, z: -11.97, width: 0.74, depth: 0.62 },
  ],
  fabricRacks: [-12.1, -9.4, -6.7].map((z) => ({ x: -11.64, z, width: 1.42, depth: 2.46 })),
  sewingTables: [-8.1, -4.9].flatMap((x) =>
    [-6.25, -9.5].map((z) => ({ x, z, width: 1.8, depth: 1.54 })),
  ),
  garmentRack: { x: -3.15, z: -12.24, width: 2.55, depth: 0.96 },
  styling: [-3.2, -6.1].map((z) => ({ x: 10.77, z, width: 2.79, depth: 2.25 })),
  wash: { x: 10.43, z: -9.63, width: 2.55, depth: 2.58 },
  productShelf: { x: 6.9, z: -11.72, width: 3.35, depth: 1.15 },
  planters: [-7, 7].map((x) => ({ x, z: 2.68, width: 6.3, depth: 1.49 })),
  parking: [-12.1, -9.4, 9.4, 12.1].map((x) => ({ x, z: 7.85, width: 2.17, depth: 4.35 })),
};

export const salonTailorStops: Record<SalonTailorArea, readonly Stop[]> = {
  forecourt: [
    {
      id: "approach",
      label: "Covered entrance",
      point: [0, 2.5],
      detail: "The shared entrance leads to reception.",
    },
  ],
  studio: [
    {
      id: "reception",
      label: "Reception",
      point: [0, -1.7],
      detail: "Start here for either a salon visit or a tailoring appointment.",
    },
    {
      id: "fabrics",
      label: "Fabric displays",
      point: [-10, -8],
      detail: "Browse folded cloth and patterned fabrics at the workshop racks.",
    },
    {
      id: "sewing",
      label: "Sewing workshop",
      point: [-3, -8],
      detail: "The workshop has four sewing stations and space for cutting and finishing garments.",
    },
    {
      id: "fitting",
      label: "Fitting area",
      point: [-8.5, -12.5],
      detail: "The timber fitting area has full-length mirrors and dress forms.",
    },
    {
      id: "garments",
      label: "Finished outfits",
      point: [-3, -10.8],
      detail: "The rail holds a display of finished outfits.",
    },
    {
      id: "styling",
      label: "Salon styling",
      point: [8.3, -4.7],
      detail: "The styling chairs sit beside the glazed frontage.",
    },
    {
      id: "wash",
      label: "Wash station",
      point: [8, -9.6],
      detail: "The wash chair and basin are behind the styling stations.",
    },
  ],
};

const obstacles: Record<SalonTailorArea, readonly Fixture[]> = {
  forecourt: [...salonTailor.planters, ...salonTailor.parking],
  studio: [
    salonTailor.reception,
    ...salonTailor.fittingFixtures,
    ...salonTailor.fabricRacks,
    ...salonTailor.sewingTables,
    salonTailor.garmentRack,
    ...salonTailor.styling,
    salonTailor.wash,
    salonTailor.productShelf,
  ],
};

export function canWalkAtSalonTailor(area: SalonTailorArea, [x, z]: WalkPoint) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (area === "forecourt") {
    if (
      Math.abs(x) > salonTailor.lotWidth / 2 - 0.5 ||
      z < 0.5 ||
      z > salonTailor.forecourtDepth - 0.5
    )
      return false;
  } else {
    const depth = x <= -0.5 ? salonTailor.leftDepth : salonTailor.rightDepth;
    if (Math.abs(x) > salonTailor.width / 2 - 0.5 || z < -depth + 0.5 || z > -0.5) return false;
  }
  return obstacles[area].every(
    ({ x: ox, z: oz, width, depth }) =>
      Math.abs(x - ox) > width / 2 + 0.3 || Math.abs(z - oz) > depth / 2 + 0.3,
  );
}

export function salonTailorRoute(area: SalonTailorArea, from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (point) => canWalkAtSalonTailor(area, point));
}

export function salonTailorPoint([x, z]: WalkPoint): StudioPoint {
  return [x, 0.055, z];
}
