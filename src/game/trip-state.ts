import type { TravelMode } from "@/lib/transport-service";

/**
 * Animated trip between two venues. The server decides fare and trip minutes when it books the
 * trip; this reducer only plays them back. Drive time equals the trip's travel time in seconds, so
 * a 20-minute trip drives for 20 seconds.
 */
export type TripPhase =
  "idle" | "booking" | "walking" | "boarding" | "driving" | "arriving" | "done";

export type TripState = {
  phase: TripPhase;
  mode: TravelMode | null;
  destinationId: string | null;
  driveSeconds: number;
  elapsed: number;
  /** NPC passengers riding with the player on this trip (0 when there are none). */
  npcPassengers: number;
};

export type TripEvent =
  | { type: "book"; mode: TravelMode; destinationId: string }
  | { type: "booked"; tripMinutes: number; npcPassengers?: number }
  | { type: "failed" }
  | { type: "reachedStop" }
  | { type: "boarded" }
  | { type: "tick"; seconds: number }
  | { type: "arrived" }
  | { type: "skip" }
  | { type: "reset" };

export const INITIAL_TRIP: TripState = {
  phase: "idle",
  mode: null,
  destinationId: null,
  driveSeconds: 0,
  elapsed: 0,
  npcPassengers: 0,
};

/** Server trip minutes become drive seconds one-for-one. Never less than one second. */
export function tripDriveSeconds(tripMinutes: number) {
  return Number.isFinite(tripMinutes) ? Math.max(1, Math.round(tripMinutes)) : 1;
}

/** 0 to 1 along the drive. */
export function tripDriveProgress(state: TripState) {
  if (state.driveSeconds <= 0) return 0;
  return Math.min(1, state.elapsed / state.driveSeconds);
}

export function tripReducer(state: TripState, event: TripEvent): TripState {
  if (event.type === "reset") return INITIAL_TRIP;
  // Skip goes straight to the destination from any part of a booked trip that is playing.
  if (event.type === "skip") {
    return state.phase === "walking" ||
      state.phase === "boarding" ||
      state.phase === "driving" ||
      state.phase === "arriving"
      ? { ...state, phase: "done", elapsed: state.driveSeconds }
      : state;
  }

  switch (state.phase) {
    case "idle":
      return event.type === "book"
        ? {
            ...INITIAL_TRIP,
            phase: "booking",
            mode: event.mode,
            destinationId: event.destinationId,
          }
        : state;

    case "booking":
      if (event.type === "booked") {
        return {
          ...state,
          phase: "walking",
          driveSeconds: tripDriveSeconds(event.tripMinutes),
          elapsed: 0,
          npcPassengers: event.npcPassengers ?? 0,
        };
      }
      return event.type === "failed" ? INITIAL_TRIP : state;

    case "walking":
      if (event.type !== "reachedStop") return state;
      // Walking the whole way needs no vehicle, so the character goes straight into the drive.
      return { ...state, phase: state.mode === "walking" ? "driving" : "boarding" };

    case "boarding":
      return event.type === "boarded" ? { ...state, phase: "driving" } : state;

    case "driving": {
      if (event.type !== "tick") return state;
      const elapsed = state.elapsed + Math.max(0, event.seconds);
      return elapsed >= state.driveSeconds
        ? { ...state, elapsed: state.driveSeconds, phase: "arriving" }
        : { ...state, elapsed };
    }

    case "arriving":
      return event.type === "arrived" ? { ...state, phase: "done" } : state;

    case "done":
      return state;
  }
}
