import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const SHOWROOM_LAYOUT = {
  width: 16,
  depth: 18,
  entrance: [0, 7.5] as WalkPoint,
  clearance: 0.35,
  entranceWidth: 3,
  exteriorSpawn: [0, 12] as WalkPoint,
  exteriorDoor: [0, 9.5] as WalkPoint,
  displayWidth: 3.6,
  displayDepth: 5.8,
} as const;

export const SHOWROOM_BAYS = [
  { x: -4, z: -4 },
  { x: 4, z: -4 },
  { x: -4, z: 4 },
  { x: 4, z: 4 },
] as const;

export const SHOWROOM_RECEPTION = { x: 5.6, z: -7.5, width: 3, depth: 1.1 };

/** Display bays in a grid: four columns, with rows added as the vehicle count grows. */
const SHOWROOM_COLUMNS = 4;
const SHOWROOM_BAY_SPACING_X = 6;
const SHOWROOM_BAY_SPACING_Z = 7;

export function createShowroomLayout(count: number) {
  const columns = Math.min(SHOWROOM_COLUMNS, Math.max(1, count));
  const rows = Math.max(2, Math.ceil(count / columns));
  const width = Math.max(SHOWROOM_LAYOUT.width, columns * SHOWROOM_BAY_SPACING_X + 2);
  const depth = rows * SHOWROOM_BAY_SPACING_Z + 6;
  const front = depth / 2;
  return {
    ...SHOWROOM_LAYOUT,
    width,
    depth,
    entrance: [0, front - 1.5] as WalkPoint,
    threshold: [0, front] as WalkPoint,
    exteriorSpawn: [0, front + 3] as WalkPoint,
    exteriorDoor: [0, front + 0.5] as WalkPoint,
    bays: Array.from({ length: count }, (_, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      return {
        x: (column - (columns - 1) / 2) * SHOWROOM_BAY_SPACING_X,
        z: front - 5 - row * SHOWROOM_BAY_SPACING_Z,
      };
    }),
    reception: { ...SHOWROOM_RECEPTION, x: width / 2 - 2.4, z: -front + 1.5 },
  };
}

export type ShowroomLayout = ReturnType<typeof createShowroomLayout>;

export function showroomNavigation(
  layout = createShowroomLayout(4),
  fixtures: readonly { x: number; z: number; width: number; depth: number }[] = [],
) {
  const obstacles = [
    ...layout.bays.map((bay) => ({
      ...bay,
      width: layout.displayWidth,
      depth: layout.displayDepth,
    })),
    layout.reception,
    ...fixtures,
  ];
  const canWalk = ([x, z]: WalkPoint) =>
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    Math.abs(x) < layout.width / 2 - layout.clearance &&
    Math.abs(z) < layout.depth / 2 - layout.clearance &&
    obstacles.every(
      (o) =>
        Math.abs(x - o.x) > o.width / 2 + layout.clearance ||
        Math.abs(z - o.z) > o.depth / 2 + layout.clearance,
    );
  const route = (from: WalkPoint, to: WalkPoint) =>
    findGridWalkPath(from, to, canWalk, Math.ceil(layout.width * layout.depth * 4));
  function approach(from: WalkPoint, bayIndex: number) {
    const bay = layout.bays[bayIndex];
    if (!bay) return null;
    const target: WalkPoint = [bay.x - Math.sign(bay.x) * (layout.displayWidth / 2 + 0.85), bay.z];
    return route(from, target);
  }
  return { canWalk, route, approach };
}

/** The forecourt is walkable; the building and road are not. */
export function showroomExteriorRoute(
  from: WalkPoint,
  to: WalkPoint,
  layout = createShowroomLayout(4),
) {
  const front = layout.depth / 2;
  return findGridWalkPath(
    from,
    to,
    ([x, z]) =>
      Number.isFinite(x) &&
      Number.isFinite(z) &&
      Math.abs(x) <= layout.width / 2 &&
      z >= front + 0.5 &&
      z <= front + 3,
  );
}
