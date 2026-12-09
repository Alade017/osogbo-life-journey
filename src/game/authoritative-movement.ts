import type { MovementIntent, NetworkPlayerSnapshot } from "./multiplayer-state.ts";
import {
  neighborhoodBuildingFootprint,
  neighborhoodObstacleFootprint,
} from "./neighborhood-geometry.ts";
import {
  NEIGHBORHOOD_OBJECTS,
  WORLD_SCALE,
  toScene,
  validCheckpoint,
  type NeighborhoodObstacle,
  type NeighborhoodObject,
  type WorldPoint,
} from "./neighborhood-model.ts";

export const PLAYER_SPEED = 0.6875;
export const PLAYER_WORLD_BOUNDS = { minX: 0, maxX: 24, minY: 0, maxY: 20 } as const;

export function canOccupyNeighborhoodPoint(
  point: WorldPoint,
  origin: WorldPoint,
  objects: readonly NeighborhoodObject[] = NEIGHBORHOOD_OBJECTS,
  obstacles: readonly NeighborhoodObstacle[] = [],
) {
  const scenePoint = toScene(point, origin);
  const body = {
    left: scenePoint.x - 8,
    right: scenePoint.x + 8,
    top: scenePoint.y + 8,
    bottom: scenePoint.y + 20,
  };
  const canOccupyObjects = objects.every((object) => {
    if (object.kind === "npc" || object.walkIn) return true;
    const footprint = neighborhoodBuildingFootprint(object);
    const solid = {
      ...footprint,
      right: footprint.left + footprint.width,
      bottom: footprint.top + footprint.height,
    };
    return (
      body.right <= solid.left ||
      body.left >= solid.right ||
      body.bottom <= solid.top ||
      body.top >= solid.bottom
    );
  });
  if (!canOccupyObjects) return false;
  return obstacles.every((obstacle) => {
    const footprint = neighborhoodObstacleFootprint(obstacle);
    const solid = {
      ...footprint,
      right: footprint.left + footprint.width,
      bottom: footprint.top + footprint.height,
    };
    return (
      body.right <= solid.left ||
      body.left >= solid.right ||
      body.bottom <= solid.top ||
      body.top >= solid.bottom
    );
  });
}

/** Build a reusable collision checker when many points share the same scene geometry. */
export function createNeighborhoodOccupancyChecker(
  origin: WorldPoint,
  objects: readonly NeighborhoodObject[] = NEIGHBORHOOD_OBJECTS,
  obstacles: readonly NeighborhoodObstacle[] = [],
) {
  const objectSolids = objects
    .filter((object) => object.kind !== "npc" && !object.walkIn)
    .map((object) => {
      const footprint = neighborhoodBuildingFootprint(object);
      return {
        left: footprint.left,
        right: footprint.left + footprint.width,
        top: footprint.top,
        bottom: footprint.top + footprint.height,
      };
    });
  const obstacleSolids = obstacles.map((obstacle) => {
    const footprint = neighborhoodObstacleFootprint(obstacle);
    return {
      left: footprint.left,
      right: footprint.left + footprint.width,
      top: footprint.top,
      bottom: footprint.top + footprint.height,
    };
  });

  return (point: WorldPoint) => {
    const scenePoint = toScene(point, origin);
    const body = {
      left: scenePoint.x - 8,
      right: scenePoint.x + 8,
      top: scenePoint.y + 8,
      bottom: scenePoint.y + 20,
    };
    const clears = (solid: (typeof objectSolids)[number]) =>
      body.right <= solid.left ||
      body.left >= solid.right ||
      body.bottom <= solid.top ||
      body.top >= solid.bottom;

    return objectSolids.every(clears) && obstacleSolids.every(clears);
  };
}

export function canRestoreNeighborhoodCheckpoint(
  point: WorldPoint,
  origin: WorldPoint,
  objects: readonly NeighborhoodObject[] = NEIGHBORHOOD_OBJECTS,
  obstacles: readonly NeighborhoodObstacle[] = [],
) {
  return validCheckpoint(point) && canOccupyNeighborhoodPoint(point, origin, objects, obstacles);
}

/** Preserve valid checkpoints; otherwise choose the closest sampled walkable position
 * around the district entrance. Recovery is server-owned and never disables collisions.
 * Reject a completely obstructed layout rather than spawning an immovable character.
 */
export function resolveNeighborhoodSpawn(
  saved: WorldPoint | null,
  origin: WorldPoint,
  objects: readonly NeighborhoodObject[] = NEIGHBORHOOD_OBJECTS,
  obstacles: readonly NeighborhoodObstacle[] = [],
): WorldPoint | null {
  if (![origin.x, origin.y].every(Number.isFinite)) return null;
  const free = createNeighborhoodOccupancyChecker(origin, objects, obstacles);
  const usable = (point: WorldPoint) => validCheckpoint(point) && free(point);
  if (saved && usable(saved)) return saved;
  if (usable(origin)) return origin;

  // Match the existing player footprint width (16 scene units) for bounded sampling.
  const step = 16 / WORLD_SCALE;
  const { minX, maxX, minY, maxY } = PLAYER_WORLD_BOUNDS;
  let nearest: WorldPoint | null = null;
  let bestDistance = Infinity;
  for (let row = 0; row <= Math.ceil((maxY - minY) / step); row += 1) {
    const y = Math.min(maxY, minY + row * step);
    const dy = y - origin.y;
    if (dy * dy > bestDistance) continue;
    for (let column = 0; column <= Math.ceil((maxX - minX) / step); column += 1) {
      const x = Math.min(maxX, minX + column * step);
      const dx = x - origin.x;
      const distance = dx * dx + dy * dy;
      if (distance >= bestDistance) continue;
      const point = { x, y };
      if (!usable(point)) continue;
      nearest = point;
      bestDistance = distance;
    }
  }
  return nearest;
}

export function parseMovementIntent(value: unknown): MovementIntent | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  const x = candidate["x"];
  const y = candidate["y"];
  if (
    typeof x !== "number" ||
    typeof y !== "number" ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    Math.abs(x) > 1 ||
    Math.abs(y) > 1 ||
    (x !== 0 && Math.abs(x) !== 1) ||
    (y !== 0 && Math.abs(y) !== 1)
  )
    return null;
  return { x, y };
}

export function stepAuthoritativePosition(
  player: Pick<NetworkPlayerSnapshot, "x" | "y">,
  intent: MovementIntent,
  deltaSeconds: number,
  origin: WorldPoint = { x: 7, y: 6 },
  objects: readonly NeighborhoodObject[] = NEIGHBORHOOD_OBJECTS,
  obstacles: readonly NeighborhoodObstacle[] = [],
) {
  if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return { x: player.x, y: player.y };
  const magnitude = Math.hypot(intent.x, intent.y);
  if (!magnitude) return { x: player.x, y: player.y };
  const distance = (PLAYER_SPEED * Math.min(deltaSeconds, 0.1)) / magnitude;
  const next = {
    x: Math.max(
      PLAYER_WORLD_BOUNDS.minX,
      Math.min(PLAYER_WORLD_BOUNDS.maxX, player.x + intent.x * distance),
    ),
    y: Math.max(
      PLAYER_WORLD_BOUNDS.minY,
      Math.min(PLAYER_WORLD_BOUNDS.maxY, player.y + intent.y * distance),
    ),
  };
  if (canOccupyNeighborhoodPoint(next, origin, objects, obstacles)) return next;
  const horizontal = { ...next, y: player.y };
  if (canOccupyNeighborhoodPoint(horizontal, origin, objects, obstacles)) return horizontal;
  const vertical = { x: player.x, y: next.y };
  return canOccupyNeighborhoodPoint(vertical, origin, objects, obstacles)
    ? vertical
    : { x: player.x, y: player.y };
}

export function movementFacing(intent: MovementIntent, currentFacing: string) {
  if (!intent.x && !intent.y) return currentFacing;
  if (Math.abs(intent.x) > Math.abs(intent.y)) return intent.x < 0 ? "west" : "east";
  return intent.y < 0 ? "north" : "south";
}
