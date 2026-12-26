import { findGridWalkPath, nearestWalkPoint, type WalkPoint } from "./grid-walk-path";

export const CENTRAL_MOSQUE_SLUG = "osogbo-central-mosque";
export type MosqueArea = "court" | "hall" | "mezzanine";
export type MosqueRect = { x: number; z: number; width: number; depth: number };
export type MosquePoint = [number, number, number];

export const centralMosque = {
  width: 23,
  depth: 17,
  upperFloor: 3.92,
  courtSpawn: [0, 16] as WalkPoint,
  entrance: { court: [0, 9.5] as WalkPoint, hall: [0, 7.75] as WalkPoint },
  stair: { hall: [-9.5, 6.25] as WalkPoint, mezzanine: [-9.5, 2.75] as WalkPoint },
  ablutionDivider: { x: 5.7, z: -2.45, width: 0.22, depth: 11.8 },
  basinBank: { x: 10.6, z: -1.6, width: 1.04, depth: 9.35 },
  ablutionBench: { x: 8.68, z: -2.0, width: 0.93, depth: 6.2 },
  shoeShelf: { x: 3.02, z: 7.93, width: 3.35, depth: 0.66 },
  minbar: { x: -5.43, z: -6.9, width: 1.25, depth: 1.7 },
  courtFountain: { x: 5.65, z: 12.0, width: 3.75, depth: 3.75 },
  courtPlanters: [
    { x: -6.35, z: 11.75, width: 5.1, depth: 2.55 },
    { x: 10.5, z: 11.75, width: 2.0, depth: 4.2 },
    { x: -10.75, z: 12.1, width: 2.1, depth: 4.1 },
  ],
  upperWalls: [
    { x: -1.5, z: -5.65, width: 0.22, depth: 5.65 },
    { x: 5, z: -5.65, width: 0.22, depth: 5.65 },
    { x: -9.63, z: -2.8, width: 3.75, depth: 0.18 },
    { x: -3.0, z: -2.8, width: 3.0, depth: 0.18 },
    { x: -0.53, z: -2.8, width: 1.95, depth: 0.18 },
    { x: 3.72, z: -2.8, width: 2.56, depth: 0.18 },
    { x: 5.8, z: -2.8, width: 1.58, depth: 0.18 },
    { x: 10.13, z: -2.8, width: 2.75, depth: 0.18 },
  ],
  libraryShelves: [-7.5, -4.8].map((x) => ({ x, z: -6.25, width: 0.75, depth: 3.35 })),
  libraryTable: { x: -10.0, z: -4.7, width: 1.5, depth: 2.18 },
  lectureRows: [-7.15, -5.8, -4.45].map((z) => ({ x: 1.98, z, width: 2.83, depth: 0.52 })),
  galleryBenches: [6.6, 9.8].map((x) => ({ x, z: -7.15, width: 1.72, depth: 0.92 })),
  stairOpening: { x: -9.5, z: 3.75, width: 2.0, depth: 0.82 },
  galleryRail: { x: 0.7, z: 3.72, width: 19.6, depth: 0.15 },
};

export const mosqueHallObstacles = [
  centralMosque.ablutionDivider,
  centralMosque.basinBank,
  centralMosque.ablutionBench,
  centralMosque.shoeShelf,
  centralMosque.minbar,
  { x: -9.5, z: 4.15, width: 2.0, depth: 3.5 },
];

const outsideObstacles = [centralMosque.courtFountain, ...centralMosque.courtPlanters];
const upstairsObstacles = [
  ...centralMosque.upperWalls,
  ...centralMosque.libraryShelves,
  centralMosque.libraryTable,
  ...centralMosque.lectureRows,
  ...centralMosque.galleryBenches,
  centralMosque.galleryRail,
  centralMosque.stairOpening,
];

export const mosqueStops = {
  court: [
    { id: "fountain", label: "Fountain court", point: [3.1, 12.5] as WalkPoint },
    { id: "forecourt", label: "Main approach", point: centralMosque.courtSpawn },
  ],
  hall: [
    { id: "prayer", label: "Prayer sanctuary", point: [0, 3.5] as WalkPoint },
    { id: "ablution", label: "Ablution atrium", point: [7.5, 0] as WalkPoint },
    { id: "shoe-racks", label: "Shoe racks", point: [3, 6.5] as WalkPoint },
  ],
  mezzanine: [
    { id: "gallery", label: "Mezzanine gallery", point: [0, 2.5] as WalkPoint },
    { id: "library", label: "Library", point: [-6.15, -4.2] as WalkPoint },
    { id: "lecture", label: "Lecture room", point: [4.1, -4] as WalkPoint },
    { id: "study", label: "Reading lounge", point: [8.2, -5.4] as WalkPoint },
  ],
};

export function mosqueAreaNavigation(area: "court" | "mezzanine") {
  const outside = area === "court";
  const obstacles = outside ? outsideObstacles : upstairsObstacles;
  const canWalk = ([x, z]: WalkPoint) => {
    if (outside ? Math.abs(x) > 13.5 || z < 9.5 || z > 17.0 : Math.abs(x) > 11 || z < -8 || z > 3.5)
      return false;
    return obstacles.every(
      (f) => Math.abs(f.x - x) > f.width / 2 + 0.32 || Math.abs(f.z - z) > f.depth / 2 + 0.32,
    );
  };
  return {
    canWalk,
    route: (from: WalkPoint, to: WalkPoint) => findGridWalkPath(from, to, canWalk),
    nearest: (point: WalkPoint) => nearestWalkPoint(point, canWalk),
  };
}
