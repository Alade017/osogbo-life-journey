import { findTownRoute, type RouteCell } from "./town-route";
import type { TownMobilityPoint } from "./town-mobility";
import type { TransportInput, TransportMotion } from "./transport-motion";

export function planTransportJourney(
  rows: readonly string[],
  origin: RouteCell,
  destination: RouteCell,
  cellSize: number,
) {
  if (!Number.isFinite(cellSize) || cellSize <= 0) return null;
  const route = findTownRoute(rows, origin, destination);
  if (!route) return null;
  const width = Math.max(0, ...rows.map((row) => row.length));
  const toWorld = ([x, z]: RouteCell): TownMobilityPoint => [
    (x - (width - 1) / 2) * cellSize,
    (z - (rows.length - 1) / 2) * cellSize,
  ];
  return {
    pickup: toWorld(route.start),
    dropoff: toWorld(route.end),
    waypoints: route.cells.map(toWorld),
  };
}

export type TransportNavigationConfig = Readonly<{
  arrivalRadius: number;
  steeringAngle: number;
  braking: number;
  forwardSpeed: number;
  turnSlowdownAngle: number;
}>;

/** Local route-following intent; does not authorize travel, payment or arrival. */
export function navigateTransport(
  motion: TransportMotion,
  waypoints: readonly TownMobilityPoint[],
  index: number,
  config: TransportNavigationConfig,
): { index: number; arrived: boolean; input: TransportInput } {
  const stop = { throttle: 0, steering: 0, brake: true };
  if (!Number.isInteger(index) || index < 0 ||
      !Object.values(config).every((value) => Number.isFinite(value) && value > 0) ||
      ![motion.x, motion.z, motion.yaw, motion.speed].every(Number.isFinite) ||
      !waypoints.length || index > waypoints.length) {
    return { index, arrived: false, input: stop };
  }
  let cursor = index;
  while (cursor < waypoints.length) {
    const point = waypoints[cursor]!;
    if (!point.every(Number.isFinite)) return { index: cursor, arrived: false, input: stop };
    if (Math.hypot(point[0] - motion.x, point[1] - motion.z) > config.arrivalRadius) break;
    cursor++;
  }
  if (cursor === waypoints.length) {
    return { index: cursor, arrived: Math.abs(motion.speed) < 0.01, input: stop };
  }
  const point = waypoints[cursor]!;
  const dx = point[0] - motion.x;
  const dz = point[1] - motion.z;
  const distance = Math.hypot(dx, dz);
  const error = Math.atan2(Math.sin(Math.atan2(dx, dz) - motion.yaw), Math.cos(Math.atan2(dx, dz) - motion.yaw));
  const steering = Math.max(-1, Math.min(1, error / config.steeringAngle));
  const turnFactor = Math.max(0, 1 - Math.abs(error) / config.turnSlowdownAngle);
  const stoppingSpeed = cursor === waypoints.length - 1
    ? Math.sqrt(2 * config.braking * Math.max(0, distance - config.arrivalRadius))
    : config.forwardSpeed;
  const targetSpeed = Math.min(config.forwardSpeed * turnFactor, stoppingSpeed);
  return { index: cursor, arrived: false, input: {
    throttle: targetSpeed / config.forwardSpeed,
    steering,
    brake: targetSpeed === 0,
  } };
}
