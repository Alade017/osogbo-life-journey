import { findGridWalkPath, nearestWalkPoint, type WalkPoint } from "./grid-walk-path";
import { approachVenueFixture } from "./food-venue-navigation";
import type { VenueFixture } from "@/lib/location-venue-designs";

export const RIVERSIDE_FOOD_COURT_SLUG = "riverside-food-court";
export type RiversideArea = "deck" | "hall";
export type RiversidePoint = [number, number, number];
type Footprint = { x: number; z: number; width: number; depth: number };
type RiversideStop = {
  id: string;
  label: string;
  point: WalkPoint;
  counter?: true;
};

export const riverside = {
  hallWidth: 26,
  hallDepth: 12,
  deckWidth: 36,
  deckDepth: 13,
  doorWidth: 3,
  spawn: [11, 11] as WalkPoint,
  deckDoor: [0, 1] as WalkPoint,
  hallDoor: [0, -1] as WalkPoint,
};

export const riversideCounters = [
  { id: "grill", label: "Suya & Grill", x: -8.6, z: -8.6, width: 7.4, depth: 1.15 },
  { id: "shawarma", label: "Shawarma & Burgers", x: 0, z: -8.6, width: 7.4, depth: 1.15 },
  { id: "drinks", label: "Drinks & Smoothies", x: 8.6, z: -8.6, width: 7.4, depth: 1.15 },
] as const;

export const riversideHallTables = [
  { x: -7.1, z: -4.9, width: 4.6, depth: 1.95 },
  { x: -7.1, z: -1.9, width: 4.6, depth: 1.95 },
  { x: 0, z: -4.8, width: 4.4, depth: 1.95 },
];
export const riversideBooths = [-6.05, -3.8, -1.55].map((z) => ({
  x: 9.2,
  z,
  width: 3.1,
  depth: 1.5,
}));
export const riversideUmbrellas = [-9.75, -5.3, 5.3, 9.75].map((x) => ({
  x,
  z: 5.4,
  width: 2.45,
  depth: 2.55,
}));
export const riversidePlanters = [
  { x: -12.5, z: 8, width: 3.4, depth: 1.25 },
  { x: 12.5, z: 8, width: 3.4, depth: 1.25 },
  { x: -7.55, z: 9.2, width: 2.5, depth: 1.02 },
  { x: 7.55, z: 9.2, width: 2.5, depth: 1.02 },
];
export const riversideCanopyPosts = [-11.9, -4.15, 4.15, 11.9].map((x) => ({
  x,
  z: 2.25,
  width: 0.22,
  depth: 0.22,
}));
export const riversidePergolas = [-15.1, 15.1].map((x) => ({
  x,
  z: 4.6,
  width: 3.7,
  depth: 5.4,
}));
export const riversidePergolaTables = riversidePergolas.flatMap(({ x }) =>
  [3.3, 5.9].map((z) => ({ x, z, width: 2.3, depth: 1.65 })),
);
export const riversidePergolaPosts = riversidePergolas.flatMap(({ x, z, width, depth }) =>
  [-1, 1].flatMap((side) =>
    [-1, 1].map((end) => ({
      x: x + (side * width) / 2,
      z: z + (end * depth) / 2,
      width: 0.15,
      depth: 0.15,
    })),
  ),
);

export const riversideStops: Record<RiversideArea, readonly RiversideStop[]> = {
  deck: [
    { id: "promenade", label: "Riverside promenade", point: [0, 11.5] },
    { id: "terrace", label: "Terrace seating", point: [5.5, 7.25] },
  ],
  hall: [
    ...riversideCounters.map(({ id, label, x }) => ({
      id,
      label,
      point: [Math.round(x * 2) / 2, -7.4] as WalkPoint,
      counter: true as const,
    })),
    { id: "communal", label: "Communal tables", point: [-3.5, -4.5] },
    { id: "booths", label: "Window booths", point: [6.75, -3.5] },
  ],
};

const obstacles: Record<RiversideArea, readonly Footprint[]> = {
  deck: [
    ...riversideUmbrellas,
    ...riversidePlanters,
    ...riversideCanopyPosts,
    ...riversidePergolaTables,
    ...riversidePergolaPosts,
  ],
  hall: [...riversideCounters, ...riversideHallTables, ...riversideBooths],
};

export function canWalkAtRiverside(area: RiversideArea, [x, z]: WalkPoint) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (
    area === "deck"
      ? Math.abs(x) > riverside.deckWidth / 2 - 0.45 || z < 0.45 || z > riverside.deckDepth - 0.45
      : Math.abs(x) > riverside.hallWidth / 2 - 0.42 || z < -7.65 || z > -0.45
  )
    return false;
  return obstacles[area].every(
    (item) =>
      Math.abs(x - item.x) > item.width / 2 + 0.27 || Math.abs(z - item.z) > item.depth / 2 + 0.27,
  );
}

export function riversideRoute(area: RiversideArea, from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (point) => canWalkAtRiverside(area, point));
}

export function riversidePoint([x, z]: WalkPoint): RiversidePoint {
  return [x, 0.055, z];
}

/** Walkable hall entry for NPC dining: the same grid rules the player uses in the hall. */
export function riversideHallNavigation() {
  const canWalk = (point: WalkPoint) => canWalkAtRiverside("hall", point);
  const entry = nearestWalkPoint([0, -1.2], canWalk, 12) ?? [0, -1.2];
  return {
    entry: riverside.hallDoor,
    spawn: [entry[0], 0.06, entry[1]] as [number, number, number],
    canWalk,
    route: (from: WalkPoint, to: WalkPoint) => riversideRoute("hall", from, to),
    nearest: (point: WalkPoint) => nearestWalkPoint(point, canWalk, 6),
    approach: (from: WalkPoint, fixture: VenueFixture) =>
      approachVenueFixture(canWalk, (a, b) => riversideRoute("hall", a, b), from, fixture),
  };
}
