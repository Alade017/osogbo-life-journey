import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const ELECTRONICS_WORLD_SLUG = "post-office-cafe";
export type ElectronicsWorldArea = "forecourt" | "showroom";
export type ElectronicsWorldPoint = [number, number, number];

export const showroom = {
  width: 18,
  depth: 17,
  lotWidth: 27,
  forecourtDepth: 9,
  doorWidth: 2.8,
  spawn: [0, 7.5] as WalkPoint,
  outsideDoor: [0, 1] as WalkPoint,
  insideDoor: [0, -1] as WalkPoint,
  tvWall: { x: -8.49, z: -9.98, width: 0.73, depth: 9.2 },
  fridges: { x: -2.4, z: -16.05, width: 7.4, depth: 1.4 },
  washers: { x: -3.55, z: -13.43, width: 4.55, depth: 1.15 },
  stockroom: { x: 6.35, z: -13.75, width: 5.3, depth: 6.5 },
  checkout: { x: 5.54, z: -2.44, width: 3.6, depth: 1.65 },
  gaming: { x: 5.31, z: -7.02, width: 3.4, depth: 1.3 },
  audio: { x: 0.2, z: -10.3, width: 3.1, depth: 1.31 },
};
export const showroomComputerTables = [
  { x: -4.76, z: -8.15, width: 2.91, depth: 1.42 },
  { x: -4.76, z: -4.05, width: 2.91, depth: 1.42 },
  { x: 0.18, z: -5.64, width: 2.91, depth: 1.42 },
];
export const showroomPlanters = [-5.72, 5.72].map((x) => ({
  x,
  z: 3.3,
  width: 4.35,
  depth: 1.35,
}));
export const showroomParkedCars = [-9.7, -6.82, 6.82, 9.7].map((x) => ({
  x,
  z: 6.72,
  width: 1.95,
  depth: 3.55,
}));

type Stop = { id: string; label: string; detail: string; point: WalkPoint };
export const showroomStops: Record<ElectronicsWorldArea, readonly Stop[]> = {
  forecourt: [
    {
      id: "entry",
      label: "Covered entrance",
      detail: "The public entrance opens into the showroom.",
      point: [0, 2.6],
    },
  ],
  showroom: [
    {
      id: "tv",
      label: "TV wall",
      detail: "Compare the television display sizes from the viewing aisle.",
      point: [-7, -10.15],
    },
    {
      id: "appliances",
      label: "Home appliances",
      detail: "See the refrigerator and front-loading washer displays.",
      point: [-2.5, -11.65],
    },
    {
      id: "computing",
      label: "Computing",
      detail: "Explore the laptop and desktop display islands.",
      point: [-2.5, -6.5],
    },
    {
      id: "audio",
      label: "Home audio",
      detail: "View the speaker and soundbar display.",
      point: [0, -8.6],
    },
    {
      id: "gaming",
      label: "Gaming",
      detail: "See the console and controller display.",
      point: [5, -5.5],
    },
    {
      id: "checkout",
      label: "Service desk",
      detail: "Open the existing venue services and career options.",
      point: [3, -2.45],
    },
  ],
};

const obstacles = {
  forecourt: [...showroomPlanters, ...showroomParkedCars],
  showroom: [
    showroom.tvWall,
    showroom.fridges,
    showroom.washers,
    showroom.stockroom,
    showroom.checkout,
    showroom.gaming,
    showroom.audio,
    ...showroomComputerTables,
  ],
};

export function canWalkAtElectronicsWorld(area: ElectronicsWorldArea, [x, z]: WalkPoint) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (
    area === "forecourt"
      ? Math.abs(x) > showroom.lotWidth / 2 - 0.47 || z < 0.45 || z > showroom.forecourtDepth - 0.45
      : Math.abs(x) > showroom.width / 2 - 0.42 || z < -showroom.depth + 0.42 || z > -0.45
  )
    return false;

  return obstacles[area].every(
    ({ x: ox, z: oz, width, depth }) =>
      Math.abs(x - ox) > width / 2 + 0.27 || Math.abs(z - oz) > depth / 2 + 0.27,
  );
}

export function electronicsWorldRoute(area: ElectronicsWorldArea, from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (point) => canWalkAtElectronicsWorld(area, point));
}

export function electronicsWorldPoint([x, z]: WalkPoint): ElectronicsWorldPoint {
  return [x, 0.055, z];
}
