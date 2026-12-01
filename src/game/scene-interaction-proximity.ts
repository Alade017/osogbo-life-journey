import type { WalkPoint } from "./grid-walk-path";

export const SCENE_INTERACTION_RADIUS = 2.2;

export function nearestSceneInteraction<T extends { id: string; point: WalkPoint }>(
  targets: readonly T[],
  player: WalkPoint,
  radius = SCENE_INTERACTION_RADIUS,
): T | null {
  if (!player.every(Number.isFinite) || !Number.isFinite(radius) || radius < 0) return null;
  let nearest: T | null = null;
  let distance = radius * radius;
  for (const target of targets) {
    const dx = target.point[0] - player[0];
    const dz = target.point[1] - player[1];
    const squared = dx * dx + dz * dz;
    if (Number.isFinite(squared) && (squared < distance || (!nearest && squared === distance))) {
      nearest = target;
      distance = squared;
    }
  }
  return nearest;
}
