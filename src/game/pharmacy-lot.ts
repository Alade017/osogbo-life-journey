import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const PHARMACY = {
  width: 14,
  depth: 10,
  front: 5,
  doorWidth: 2.4,
  spawn: [0, 9] as WalkPoint,
  porch: [0, 6] as WalkPoint,
  lobby: [0, 4] as WalkPoint,
};

const fixtures = [
  {
    id: "shelves",
    label: "Retail shelves",
    x: -3,
    z: 1,
    width: 1.1,
    depth: 4,
    approach: [-1.5, 1],
  },
  {
    id: "wellness",
    label: "Wellness shelves",
    x: 0,
    z: 0,
    width: 1.1,
    depth: 3,
    approach: [1.5, 0],
  },
  {
    id: "counter",
    label: "Dispensary counter",
    x: 3.4,
    z: -1.75,
    width: 5.6,
    depth: 1,
    approach: [3.5, -0.5],
  },
  {
    id: "waiting",
    label: "Waiting seats",
    x: -5.6,
    z: 3.55,
    width: 2,
    depth: 0.75,
    approach: [-5.5, 2.5],
  },
] as const;

export const pharmacyFixtures = fixtures;

export const pharmacyCourtyard = [
  { x: -4.8, z: 7.5, width: 3.4, depth: 1.3 },
  { x: 4.45, z: 6.35, width: 3.7, depth: 0.95 },
  { x: 8.5, z: 6.2, width: 2.2, depth: 4.2 },
  { x: 8.5, z: 1.6, width: 2.2, depth: 4.2 },
] as const;

function clears(
  point: WalkPoint,
  obstacles: ReadonlyArray<{ x: number; z: number; width: number; depth: number }>,
) {
  return obstacles.every(
    ({ x, z, width, depth }) =>
      Math.abs(point[0] - x) > width / 2 + 0.3 || Math.abs(point[1] - z) > depth / 2 + 0.3,
  );
}

export function pharmacyRoute(from: WalkPoint, to: WalkPoint, inside: boolean) {
  return findGridWalkPath(from, to, (point) => {
    const [x, z] = point;
    if (inside) {
      return (
        Math.abs(x) <= 6.5 &&
        z >= -4.5 &&
        z <= 4.5 &&
        !(z < -1.45 && x >= 0.5) &&
        clears(point, fixtures)
      );
    }
    return z >= 5.5 && z <= 9.5 && Math.abs(x) <= 9.5 && clears(point, pharmacyCourtyard);
  });
}
