import { INRIDE_APPROACH_SHARE, type InRideStatus } from "./inride";

/**
 * Where the InRide car and the rider stand in the 3D street, from the trip status and the route
 * progress. The car drives along +x (heading π/2). The rider stands on the car's passenger side,
 * at z = RIDER_SIDE_Z, beside the front-left door, so the car stops with that door next to the rider.
 */
export const INRIDE_SPAWN_X = -42;
export const INRIDE_PICKUP_X = 0;
export const INRIDE_DESTINATION_X = 60;
export const INRIDE_RIDER_SIDE_Z = -1.9;
/** Where the rider waits for the car, and where they stand beside the car at the door. */
export const INRIDE_WAIT_Z = -2.6;
export const INRIDE_STAND_Z = -2.0;
/** The rear-left door is the rider's door: its hinge is at the front edge, centred about z = -0.47 in the model frame. */
export const INRIDE_REAR_DOOR_CENTRE_Z = -0.47;
/** Seat positions in the model's own frame: x across the car, z along it. */
export const INRIDE_DRIVER_SEAT = { x: 0.38, z: 0.16 } as const;
export const INRIDE_REAR_SEAT = { x: 0.38, z: -0.76 } as const;

export type InRideStandPoint = {
  x: number;
  z: number;
  facing: "north" | "south" | "east" | "west";
};

/**
 * Where the rider stands outside the car for a trip status, or null when they are inside (riding)
 * or there is no trip. `carX` is the car's position, which is the pickup or destination when it stops.
 */
export function inRiderStandPoint(
  status: InRideStatus | null,
  carX: number,
): InRideStandPoint | null {
  switch (status) {
    case "searching":
    case "counter_offer":
    case "driver_en_route":
      return { x: INRIDE_PICKUP_X, z: INRIDE_WAIT_Z, facing: "west" };
    case "driver_arrived":
      return { x: carX + INRIDE_REAR_DOOR_CENTRE_Z, z: INRIDE_STAND_Z, facing: "south" };
    case "completed":
      return {
        x: INRIDE_DESTINATION_X + INRIDE_REAR_DOOR_CENTRE_Z,
        z: INRIDE_STAND_Z,
        facing: "west",
      };
    default:
      return null;
  }
}
export const INRIDE_HEADING = Math.PI / 2;

export type InRideRider = "pickup" | "inside" | "destination";

export type InRidePose = {
  carVisible: boolean;
  carX: number;
  moving: boolean;
  /** The passenger door the rider uses is open. */
  doorOpen: boolean;
  rider: InRideRider;
};

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

function easeOut(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOut(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** The car and rider positions for a trip status. `progress` is the 0–1 value from inRideProgress. */
export function inRidePose(status: InRideStatus | null, progress: number): InRidePose {
  switch (status) {
    case "driver_en_route": {
      const t = clamp01(progress / INRIDE_APPROACH_SHARE);
      return {
        carVisible: true,
        carX: INRIDE_SPAWN_X + (INRIDE_PICKUP_X - INRIDE_SPAWN_X) * easeOut(t),
        moving: t < 1,
        doorOpen: false,
        rider: "pickup",
      };
    }
    case "driver_arrived":
      return {
        carVisible: true,
        carX: INRIDE_PICKUP_X,
        moving: false,
        doorOpen: true,
        rider: "pickup",
      };
    case "riding": {
      const t = clamp01((progress - INRIDE_APPROACH_SHARE) / (1 - INRIDE_APPROACH_SHARE));
      return {
        carVisible: true,
        carX: INRIDE_PICKUP_X + (INRIDE_DESTINATION_X - INRIDE_PICKUP_X) * easeInOut(t),
        moving: t < 1,
        doorOpen: false,
        rider: "inside",
      };
    }
    case "completed":
      return {
        carVisible: true,
        carX: INRIDE_DESTINATION_X,
        moving: false,
        doorOpen: true,
        rider: "destination",
      };
    default:
      return {
        carVisible: false,
        carX: INRIDE_SPAWN_X,
        moving: false,
        doorOpen: false,
        rider: "pickup",
      };
  }
}
