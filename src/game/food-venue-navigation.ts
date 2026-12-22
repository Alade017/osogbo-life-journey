import {
  findGridWalkPath,
  nearestWalkPoint,
  walkPathDistance,
  type WalkPoint,
} from "@/game/grid-walk-path";
import { FOOD_VENUE_LAYOUTS, type FoodVenueVariant } from "@/game/food-venue-layout";
import type { VenueFixture } from "@/lib/location-venue-designs";

type Solid = { x: number; z: number; width: number; depth: number };
const PLAYER_RADIUS = 0.32;
const APPROACH_GAP = 0.62;

function fixtureSolid(fixture: VenueFixture): Solid {
  const footprint =
    fixture.kind === "counter"
      ? { width: 5.8, depth: 1.15 }
      : fixture.kind === "table"
        ? { width: 3.2, depth: 2.5 }
        : { width: 1.2, depth: 0.85 };
  return { x: fixture.position[0], z: fixture.position[1], ...footprint };
}

/** Walkable stand-off point beside a fixture, reached through the venue's own route. */
export function approachVenueFixture(
  canWalk: (point: WalkPoint) => boolean,
  route: (from: WalkPoint, to: WalkPoint) => WalkPoint[] | null,
  from: WalkPoint,
  fixture: VenueFixture,
): WalkPoint[] | null {
  const solid = fixtureSolid(fixture);
  const gap = APPROACH_GAP + PLAYER_RADIUS;
  const candidates: WalkPoint[] = [
    [solid.x, solid.z + solid.depth / 2 + gap],
    [solid.x, solid.z - solid.depth / 2 - gap],
    [solid.x - solid.width / 2 - gap, solid.z],
    [solid.x + solid.width / 2 + gap, solid.z],
  ];
  let best: WalkPoint[] | null = null;
  for (const target of candidates) {
    if (!canWalk(target)) continue;
    const path = route(from, target);
    if (path && (!best || walkPathDistance(path) < walkPathDistance(best))) best = path;
  }
  return best;
}

/** Collision geometry follows the oversized serving line and bench-table models in BukaInteriorScene. */
export function foodVenueNavigation(variant: FoodVenueVariant, fixtures: readonly VenueFixture[]) {
  const { width, depth } = FOOD_VENUE_LAYOUTS[variant];
  const solids = fixtures.map(fixtureSolid);
  const canWalk = ([x, z]: WalkPoint) => {
    if (![x, z].every(Number.isFinite)) return false;
    if (
      Math.abs(x) > width / 2 - PLAYER_RADIUS ||
      z > depth / 2 - PLAYER_RADIUS ||
      z < -depth / 2 + 0.55
    )
      return false;
    return solids.every(
      (solid) =>
        Math.abs(x - solid.x) >= solid.width / 2 + PLAYER_RADIUS ||
        Math.abs(z - solid.z) >= solid.depth / 2 + PLAYER_RADIUS,
    );
  };
  const route = (from: WalkPoint, to: WalkPoint) => findGridWalkPath(from, to, canWalk);
  const nearest = (point: WalkPoint) => nearestWalkPoint(point, canWalk, 4);

  const approach = (from: WalkPoint, fixture: VenueFixture) =>
    approachVenueFixture(canWalk, route, from, fixture);
  // The front-edge walk point is the authored interior threshold used by scene entry.
  const entry: WalkPoint = nearest([0, depth / 2 - 0.8]) ?? [0, depth / 2 - 0.8];
  return {
    entry,
    spawn: [entry[0], 0.06, entry[1]] as [number, number, number],
    canWalk,
    route,
    nearest,
    approach,
  };
}
