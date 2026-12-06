import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const bukaLocation = {
  id: "olaiya-buka",
  district: "city-centre",
  name: "Mama Sikira Buka Kitchen",
};

export function bukaDestination() {
  return {
    to: "/location/$slug" as const,
    params: { slug: bukaLocation.district },
    search: { landmark: bukaLocation.id },
  };
}

export type BukaArea = "forecourt" | "hall" | "patio";
export type BukaRect = { x: number; z: number; width: number; depth: number };

export const bukaLot = { x: 0, z: 1.5, width: 37, depth: 30 };
export const bukaHall = [
  { x: -2, z: -4.5, width: 20, depth: 11 },
  { x: -7, z: 3, width: 10, depth: 4 },
] as const;
export const bukaPatio = { x: 11.5, z: 0.5, width: 7, depth: 11 };
export const bukaSpawn: WalkPoint = [-4.5, 13];
export const bukaDoors = {
  entrance: {
    from: "forecourt",
    to: "hall",
    fromPoint: [-4.5, 6],
    toPoint: [-4.5, 4],
    title: "Buffet hall",
    reverseTitle: "Forecourt",
  },
  grill: {
    from: "hall",
    to: "patio",
    fromPoint: [7, -2],
    toPoint: [9, -2],
    title: "Suya patio",
    reverseTitle: "Buffet hall",
  },
  patio: {
    from: "forecourt",
    to: "patio",
    fromPoint: [11.5, 7],
    toPoint: [11.5, 5],
    title: "Suya patio",
    reverseTitle: "Forecourt",
  },
} as const satisfies Record<
  string,
  {
    from: BukaArea;
    to: BukaArea;
    fromPoint: WalkPoint;
    toPoint: WalkPoint;
    title: string;
    reverseTitle: string;
  }
>;

export type BukaDoor = keyof typeof bukaDoors;
type BukaStop = BukaRect & {
  id: string;
  label: string;
  kind: "buffet" | "table" | "grill";
  approach: WalkPoint;
};

export const bukaStops: Record<BukaArea, readonly BukaStop[]> = {
  forecourt: [],
  hall: [
    {
      id: "buffet",
      label: "Buffet counter",
      kind: "buffet",
      x: -3,
      z: -8.25,
      width: 13,
      depth: 1.35,
      approach: [-3, -6.5],
    },
    {
      id: "shared",
      label: "Shared dining table",
      kind: "table",
      x: -7.5,
      z: -3.5,
      width: 4,
      depth: 2.5,
      approach: [-4.5, -3.5],
    },
    {
      id: "window",
      label: "Window seating",
      kind: "table",
      x: -8.25,
      z: 2,
      width: 3.5,
      depth: 2.25,
      approach: [-5.5, 2],
    },
    {
      id: "dining",
      label: "Dining table",
      kind: "table",
      x: 2.5,
      z: -1.65,
      width: 3.65,
      depth: 2.4,
      approach: [2.5, -4],
    },
  ],
  patio: [
    {
      id: "suya",
      label: "Suya grill",
      kind: "grill",
      x: 11.65,
      z: -3.6,
      width: 4.7,
      depth: 1.1,
      approach: [11.5, -1.75],
    },
    {
      id: "patio-table",
      label: "Patio seating",
      kind: "table",
      x: 12.25,
      z: 2.55,
      width: 2.45,
      depth: 2.3,
      approach: [10, 2.5],
    },
  ],
};

export const bukaPlanters = [
  { x: -12.4, z: 7.15, width: 5.5, depth: 1.65 },
  { x: -8, z: 10.5, width: 3.5, depth: 1.65 },
  { x: -0.25, z: 8.3, width: 3.4, depth: 1.6 },
  { x: 5.4, z: 3.7, width: 3.1, depth: 1.7 },
  { x: 15.65, z: 5, width: 1.1, depth: 3.1 },
] as const;

export const bukaParking = [-6.5, -2, 2.5].map((z) => ({ x: -15.5, z, width: 4.6, depth: 2.4 }));
export const bukaCanopyPosts = [-8.1, -1.3].map((x) => ({ x, z: 7.84, width: 0.2, depth: 0.2 }));
const yardObstacles = [...bukaHall, bukaPatio, ...bukaPlanters, ...bukaParking, ...bukaCanopyPosts];
const clearance = 0.32;

function contains(rect: BukaRect, [x, z]: WalkPoint, padding = 0) {
  return (
    Math.abs(x - rect.x) < rect.width / 2 + padding &&
    Math.abs(z - rect.z) < rect.depth / 2 + padding
  );
}

export function canWalkInBuka(area: BukaArea, point: WalkPoint) {
  const [x, z] = point;
  if (area === "forecourt") {
    return (
      contains(bukaLot, point, -clearance) &&
      !yardObstacles.some((item) => contains(item, point, clearance))
    );
  }
  const inHall = x >= -11.5 && x <= 7.5 && z >= -9.5 && z <= 4.5 && (z <= 0.5 || x <= -2.5);
  if (area === "hall" ? !inHall : !contains(bukaPatio, point, -clearance)) return false;
  return !bukaStops[area].some((item) => contains(item, point, clearance));
}

export function routeInBuka(area: BukaArea, from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (point) => canWalkInBuka(area, point));
}
