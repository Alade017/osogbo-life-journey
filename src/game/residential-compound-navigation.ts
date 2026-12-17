import {
  findGridWalkPath,
  nearestWalkPoint,
  walkPathDistance,
  type WalkPoint,
} from "./grid-walk-path";
import { HOUSE_ROOM_SIZE } from "@/components/game/housing/house-room-contract";
import {
  RESIDENTIAL_COMPOUND,
  RESIDENTIAL_GARAGE,
  compoundFeatures,
  type CompoundFeatureId,
} from "./residential-compound";

const HALF_WIDTH = RESIDENTIAL_COMPOUND.width / 2;
const HALF_DEPTH = RESIDENTIAL_COMPOUND.depth / 2;
const CLEARANCE = 0.32;
const APPROACH_GAP = 0.55;
const HOME_APPROACH_CORRIDOR_Z = 2.75;

type Obstacle = { x: number; z: number; width: number; depth: number };

export const RESIDENTIAL_COMPOUND_SPAWN: WalkPoint = [0, 8];

/** Navigation footprints match the redesigned 28 × 24 m compound and selected player home. */
export function residentialCompoundNavigation(homeTypeId?: string | null) {
  const [homeWidth, homeDepth] = homeTypeId && HOUSE_ROOM_SIZE[homeTypeId]
    ? HOUSE_ROOM_SIZE[homeTypeId]
    : [6.2, 4.2];
  const features = compoundFeatures(true, homeTypeId);
  const obstacles: Obstacle[] = [
    { x: 0, z: -HALF_DEPTH + 0.2, width: RESIDENTIAL_COMPOUND.width, depth: 0.3 },
    { x: -HALF_WIDTH + 0.2, z: 0, width: 0.3, depth: RESIDENTIAL_COMPOUND.depth },
    { x: HALF_WIDTH - 0.2, z: 0, width: 0.3, depth: RESIDENTIAL_COMPOUND.depth },
    { x: -7.8, z: HALF_DEPTH - 0.2, width: 12.4, depth: 0.3 },
    { x: 7.8, z: HALF_DEPTH - 0.2, width: 12.4, depth: 0.3 },
    { x: -1.7, z: HALF_DEPTH - 0.2, width: 0.4, depth: 0.4 },
    { x: 1.7, z: HALF_DEPTH - 0.2, width: 0.4, depth: 0.4 },
    { x: 0, z: -4, width: homeWidth, depth: homeDepth },
    { x: -10.5, z: -1.5, width: 4.2, depth: 6.2 },
    { x: 10.5, z: -1.5, width: 4.2, depth: 6.2 },
    { x: 0, z: 5.2, width: 2.6, depth: 1.0 },
    { x: -10, z: 5.5, width: 2.2, depth: 2.2 },
    { x: 10, z: 5.5, width: 3.4, depth: 1.6 },
    { x: 10, z: -6.5, width: 3.5, depth: 2.8 },
    {
      x: RESIDENTIAL_GARAGE.x,
      z: RESIDENTIAL_GARAGE.z,
      width: RESIDENTIAL_GARAGE.width,
      depth: RESIDENTIAL_GARAGE.depth,
    },
  ];

  const canWalk = ([x, z]: WalkPoint) =>
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x > -HALF_WIDTH + CLEARANCE &&
    x < HALF_WIDTH - CLEARANCE &&
    z > -HALF_DEPTH + CLEARANCE &&
    z < HALF_DEPTH - CLEARANCE &&
    obstacles.every(
      (obstacle) =>
        Math.abs(x - obstacle.x) > obstacle.width / 2 + CLEARANCE ||
        Math.abs(z - obstacle.z) > obstacle.depth / 2 + CLEARANCE,
    );

  const route = (from: WalkPoint, to: WalkPoint) => findGridWalkPath(from, to, canWalk);
  const nearest = (point: WalkPoint) => nearestWalkPoint(point, canWalk);

  function approach(from: WalkPoint, featureId: CompoundFeatureId): WalkPoint[] | null {
    const feature = features.find((item) => item.id === featureId);
    if (!feature) return null;
    const [x, z] = [feature.x, feature.z];
    const candidates: WalkPoint[] =
      featureId === "home-entry"
        ? [
            [x, Math.max(z + 0.95, HOME_APPROACH_CORRIDOR_Z)],
            [x - 1.8, Math.max(z + 0.95, HOME_APPROACH_CORRIDOR_Z)],
            [x + 1.8, Math.max(z + 0.95, HOME_APPROACH_CORRIDOR_Z)],
          ]
        : [
            [x, z + 1.6 + APPROACH_GAP],
            [x, z - 1.6 - APPROACH_GAP],
            [x - 1.8 - APPROACH_GAP, z],
            [x + 1.8 + APPROACH_GAP, z],
          ];
    let best: WalkPoint[] | null = null;
    for (const candidate of candidates) {
      if (!canWalk(candidate)) continue;
      const path = route(from, candidate);
      if (path && (!best || walkPathDistance(path) < walkPathDistance(best))) best = path;
    }
    return best;
  }

  return { canWalk, route, nearest, approach };
}
