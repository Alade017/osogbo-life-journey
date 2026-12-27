import { useCallback, useEffect, useReducer, useRef } from "react";
import { toast } from "sonner";
import { rpc } from "@/lib/game";
import type { TravelMode } from "@/lib/transport-service";
import { INITIAL_TRIP, tripReducer } from "@/game/trip-state";
import { randomNpcPassengers } from "@/game/transport-trip";

/** Visual pause before the character reaches the stop and boards. Drive time is the trip time. */
const WALK_TO_STOP_MS = 1200;
const BOARDING_MS = 800;
const STEP_OUT_MS = 600;

/**
 * Books a trip on the server, then plays it back. The server decides the fare and the travel
 * minutes; the drive lasts that many seconds. `onArrive` runs once the character has stepped out.
 */
export function useVenueTrip({ onArrive }: { onArrive?: (locationId: string) => void } = {}) {
  const [state, dispatch] = useReducer(tripReducer, INITIAL_TRIP);
  const arriveRef = useRef(onArrive);
  arriveRef.current = onArrive;
  const stateRef = useRef(state);
  stateRef.current = state;

  const start = useCallback(async (locationId: string, mode: TravelMode) => {
    dispatch({ type: "book", mode, destinationId: locationId });
    try {
      const result = await rpc.travelToLocation({ locationId, mode });
      dispatch({
        type: "booked",
        tripMinutes: result.travel_minutes,
        npcPassengers: randomNpcPassengers(mode),
      });
    } catch (error) {
      dispatch({ type: "failed" });
      toast.error(error instanceof Error ? error.message : "The trip could not be booked.");
    }
  }, []);

  const reset = useCallback(() => dispatch({ type: "reset" }), []);

  /** Ends the trip at once and goes to the destination. Booking can't be skipped: it's on the server. */
  const skip = useCallback(() => {
    const current = stateRef.current;
    const destination = current.destinationId;
    if (!destination || current.phase === "done" || current.phase === "booking") return;
    if (current.phase === "idle") return;
    dispatch({ type: "skip" });
    arriveRef.current?.(destination);
  }, []);

  useEffect(() => {
    if (state.phase === "walking") {
      const timer = window.setTimeout(() => dispatch({ type: "reachedStop" }), WALK_TO_STOP_MS);
      return () => window.clearTimeout(timer);
    }
    if (state.phase === "boarding") {
      const timer = window.setTimeout(() => dispatch({ type: "boarded" }), BOARDING_MS);
      return () => window.clearTimeout(timer);
    }
    if (state.phase === "driving") {
      // One tick per real second, so the drive lasts exactly the trip's seconds.
      const timer = window.setInterval(() => dispatch({ type: "tick", seconds: 1 }), 1000);
      return () => window.clearInterval(timer);
    }
    if (state.phase === "arriving") {
      const destination = state.destinationId;
      const timer = window.setTimeout(() => {
        dispatch({ type: "arrived" });
        if (destination) arriveRef.current?.(destination);
      }, STEP_OUT_MS);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [state.phase, state.destinationId]);

  return { state, start, reset, skip };
}
