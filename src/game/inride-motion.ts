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
/** The front-left door sits about one metre ahead of the car centre; the rider stands at that door. */
export const INRIDE_DOOR_OFFSET_X = 1.0;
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
