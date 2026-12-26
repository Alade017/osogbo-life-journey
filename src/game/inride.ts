/**
 * InRide: NPC drivers take rides from wherever the rider is, the way inDrive works. The rider offers
 * a fare, and a driver accepts or counter-offers. The server (inride_* functions) decides every
 * change; this module only reads the state for display. The timings below match the server.
 */

export type InRideStatus =
  | "searching"
  | "counter_offer"
  | "driver_en_route"
  | "driver_arrived"
  | "riding"
  | "completed"
  | "cancelled";

/** Trips that still need the rider or the server to do something. */
export const INRIDE_ACTIVE_STATUSES: readonly InRideStatus[] = [
  "searching",
  "counter_offer",
  "driver_en_route",
  "driver_arrived",
  "riding",
];

/** A rider's offer must be at least this share of the suggested fare (inride_request). */
export const INRIDE_MIN_OFFER_SHARE = 0.7;

/** Server timings, in seconds: a driver answers, a counter-offer waits, the car approaches, the ride. */
export const INRIDE_SEARCH_SECONDS = 10;
export const INRIDE_COUNTER_SECONDS = 60;
export const INRIDE_APPROACH_SECONDS = 30;
export const INRIDE_ARRIVAL_WAIT_SECONDS = 20;
export const INRIDE_RIDE_SECONDS = 180;

/** Share of the map bar covered by the drive to the rider; the rest is the ride. */
export const INRIDE_APPROACH_SHARE = 0.3;
const APPROACH_SHARE = INRIDE_APPROACH_SHARE;

export function minimumInRideOffer(suggestedMinor: number): number {
  return Math.ceil(suggestedMinor * INRIDE_MIN_OFFER_SHARE);
}

export function isActiveInRideStatus(status: InRideStatus): boolean {
  return INRIDE_ACTIVE_STATUSES.includes(status);
}

export type InRideTrip = {
  id: string;
  status: InRideStatus;
  pickupName: string;
  destinationName: string;
  suggestedMinor: number;
  offerMinor: number;
  counterMinor: number | null;
  agreedMinor: number | null;
  createdAt: string;
  agreedAt: string | null;
  arrivedAt: string | null;
  ridingAt: string | null;
};

/**
 * How far the car has come along the route, from 0 (at the rider's place) to 1 (arrived). Used for the
 * map bar on the app. Time only moves forward on the server, so this just reads the stamps.
 */
export function inRideProgress(trip: InRideTrip, now: number): number {
  const elapsed = (since: string | null, seconds: number) =>
    since === null ? 0 : Math.min(1, Math.max(0, (now - Date.parse(since)) / (seconds * 1000)));
  switch (trip.status) {
    case "driver_en_route":
      return APPROACH_SHARE * elapsed(trip.agreedAt, INRIDE_APPROACH_SECONDS);
    case "driver_arrived":
      return APPROACH_SHARE;
    case "riding":
      return APPROACH_SHARE + (1 - APPROACH_SHARE) * elapsed(trip.ridingAt, INRIDE_RIDE_SECONDS);
    case "completed":
      return 1;
    default:
      return 0;
  }
}
