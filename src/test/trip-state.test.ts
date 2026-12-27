import { describe, expect, it } from "vitest";
import {
  INITIAL_TRIP,
  tripDriveProgress,
  tripDriveSeconds,
  tripReducer,
  type TripState,
} from "@/game/trip-state";

const booked = (mode: "keke" | "walking", tripMinutes: number): TripState => {
  const booking = tripReducer(INITIAL_TRIP, { type: "book", mode, destinationId: "clinic" });
  return tripReducer(booking, { type: "booked", tripMinutes });
};

describe("trip drive time", () => {
  it("uses the trip's travel time in seconds, one for one", () => {
    expect(tripDriveSeconds(20)).toBe(20);
    expect(tripDriveSeconds(20.4)).toBe(20);
    expect(tripDriveSeconds(0)).toBe(1);
    expect(tripDriveSeconds(Number.NaN)).toBe(1);
  });
});

describe("tripReducer", () => {
  it("plays a vehicle trip through every phase", () => {
    let state = booked("keke", 20);
    expect(state.phase).toBe("walking");
    expect(state.driveSeconds).toBe(20);

    state = tripReducer(state, { type: "reachedStop" });
    expect(state.phase).toBe("boarding");
    state = tripReducer(state, { type: "boarded" });
    expect(state.phase).toBe("driving");

    state = tripReducer(state, { type: "tick", seconds: 10 });
    expect(tripDriveProgress(state)).toBeCloseTo(0.5);
    expect(state.phase).toBe("driving");

    state = tripReducer(state, { type: "tick", seconds: 10 });
    expect(state.phase).toBe("arriving");
    expect(tripDriveProgress(state)).toBe(1);

    state = tripReducer(state, { type: "arrived" });
    expect(state.phase).toBe("done");
  });

  it("skips boarding when the character walks the whole way", () => {
    const state = tripReducer(booked("walking", 12), { type: "reachedStop" });
    expect(state.phase).toBe("driving");
  });

  it("ignores events that do not belong to the current phase", () => {
    expect(tripReducer(INITIAL_TRIP, { type: "tick", seconds: 5 })).toBe(INITIAL_TRIP);
    const walking = booked("keke", 20);
    expect(tripReducer(walking, { type: "tick", seconds: 5 })).toBe(walking);
  });

  it("returns to idle when booking fails or on reset", () => {
    const booking = tripReducer(INITIAL_TRIP, {
      type: "book",
      mode: "okada",
      destinationId: "clinic",
    });
    expect(tripReducer(booking, { type: "failed" })).toEqual(INITIAL_TRIP);
    expect(tripReducer(booked("keke", 20), { type: "reset" })).toEqual(INITIAL_TRIP);
  });
});

describe("skip", () => {
  it("ends a playing trip at once, from any phase after booking", () => {
    const walking = booked("keke", 20);
    expect(tripReducer(walking, { type: "skip" })).toMatchObject({
      phase: "done",
      elapsed: 20,
    });
    const driving = tripReducer(
      tripReducer(tripReducer(walking, { type: "reachedStop" }), { type: "boarded" }),
      { type: "tick", seconds: 5 },
    );
    expect(tripReducer(driving, { type: "skip" }).phase).toBe("done");
  });

  it("does nothing while booking or when no trip is playing", () => {
    const booking = tripReducer(INITIAL_TRIP, {
      type: "book",
      mode: "okada",
      destinationId: "clinic",
    });
    expect(tripReducer(booking, { type: "skip" })).toBe(booking);
    expect(tripReducer(INITIAL_TRIP, { type: "skip" })).toBe(INITIAL_TRIP);
  });
});
