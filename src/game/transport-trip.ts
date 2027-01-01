import type { TravelMode } from "@/lib/transport-service";

/** A ground point in scene metres: [x, z]. */
export type TripPoint = readonly [number, number];

export type TripVehicleMode = Exclude<TravelMode, "walking">;

/**
 * GLB model used for each travel mode during an animated trip. `length` is the target length in
 * scene metres; the model is scaled from its own bounds so source file units do not matter.
 * Walking has no vehicle: the character walks the route itself.
 */
export const TRIP_VEHICLE_MODELS: Readonly<
  Record<TripVehicleMode, { path: string; length: number }>
> = {
  keke: { path: "/models/showrooms/keke.glb", length: 2.6 },
  okada: { path: "/models/showrooms/okada.glb", length: 2.0 },
  danfo: { path: "/models/showrooms/commercial-minibus.glb", length: 5.2 },
  // Read-only: the sedan is shared with the in-ride scene and must not be edited.
  car: { path: "/models/inride/inride-sedan.glb", length: 4.6 },
} as const;

export function tripUsesVehicle(mode: TravelMode): mode is TripVehicleMode {
  return mode !== "walking";
}

/** Passenger seats per mode, including the player. The driver's seat is separate. */
export const TRIP_CAPACITY: Readonly<Record<TravelMode, number>> = {
  walking: 0,
  keke: 3,
  okada: 1,
  danfo: 6,
  car: 0,
};

/**
 * NPC passengers for one trip: 2 to 4, capped so the player still has a seat. Okada has one seat,
 * so it carries no NPC passengers; a walking trip or a car has none either.
 */
export function randomNpcPassengers(mode: TravelMode, random: () => number = Math.random): number {
  const free = TRIP_CAPACITY[mode] - 1;
  if (free <= 0) return 0;
  return Math.min(free, 2 + Math.floor(random() * 3));
}

export type LocalPoint = readonly [number, number];

/**
 * Seats in the vehicle's own frame, in metres: +z is forward, +x is the passenger's right, and the
 * origin is the vehicle centre. Positions scale with the model's target length.
 */
export function vehicleSeats(mode: TripVehicleMode): {
  driver: LocalPoint;
  passengers: readonly LocalPoint[];
} {
  const length = TRIP_VEHICLE_MODELS[mode].length;
  const at = (x: number, fraction: number): LocalPoint => [x, fraction * length];
  switch (mode) {
    case "keke":
      return { driver: at(0, 0.25), passengers: [at(-0.35, -0.2), at(0.35, -0.2), at(0, -0.35)] };
    case "okada":
      return { driver: at(0, 0.2), passengers: [at(0, -0.3)] };
    case "danfo":
      // Two columns of three rows behind the driver, who sits front left.
      return {
        driver: at(-0.6, 0.35),
        passengers: [
          at(-0.6, 0.1),
          at(0.6, 0.1),
          at(-0.6, -0.1),
          at(0.6, -0.1),
          at(-0.6, -0.3),
          at(0.6, -0.3),
        ],
      };
    case "car":
      return { driver: at(-0.4, 0.1), passengers: [] };
  }
}

/** World position of a seat, given the vehicle's centre and heading (forward is sin, cos). */
export function seatWorldPosition(
  vehicle: { x: number; z: number; yaw: number },
  [localX, localZ]: LocalPoint,
): LocalPoint {
  const cos = Math.cos(vehicle.yaw);
  const sin = Math.sin(vehicle.yaw);
  return [vehicle.x + localX * cos + localZ * sin, vehicle.z - localX * sin + localZ * cos];
}

export type TripSample = { x: number; z: number; yaw: number; distance: number };

/** Total length of a polyline in metres. */
export function routeLength(route: readonly TripPoint[]): number {
  let total = 0;
  for (let index = 1; index < route.length; index++) {
    const [ax, az] = route[index - 1]!;
    const [bx, bz] = route[index]!;
    total += Math.hypot(bx - ax, bz - az);
  }
  return total;
}

/**
 * Position and heading at `progress` (0 to 1) along a route. Heading is the yaw that faces the
 * direction of travel, using the same convention as the character: forward is (sin yaw, cos yaw).
 */
export function sampleRoute(route: readonly TripPoint[], progress: number): TripSample {
  if (route.length === 0) return { x: 0, z: 0, yaw: 0, distance: 0 };
  if (route.length === 1) return { x: route[0]![0], z: route[0]![1], yaw: 0, distance: 0 };

  const total = routeLength(route);
  const clamped = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0));
  let remaining = total * clamped;

  for (let index = 1; index < route.length; index++) {
    const [ax, az] = route[index - 1]!;
    const [bx, bz] = route[index]!;
    const segment = Math.hypot(bx - ax, bz - az);
    if (remaining <= segment || index === route.length - 1) {
      const t = segment === 0 ? 0 : Math.min(1, remaining / segment);
      return {
        x: ax + (bx - ax) * t,
        z: az + (bz - az) * t,
        yaw: Math.atan2(bx - ax, bz - az),
        distance: total * clamped,
      };
    }
    remaining -= segment;
  }
  const last = route[route.length - 1]!;
  return { x: last[0], z: last[1], yaw: 0, distance: total };
}
