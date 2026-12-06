import { describe, expect, it } from "vitest";
import {
  OKADA_DESTINATIONS,
  OKADA_HOME,
  OKADA_RIDE_SECONDS,
  OKADA_SEARCH_SECONDS,
  rideProgress,
} from "@/game/okada-destinations";

describe("okada rides", () => {
  it("offers home and real places as destinations", () => {
    expect(OKADA_DESTINATIONS[0]).toBe(OKADA_HOME);
    expect(new Set(OKADA_DESTINATIONS).size).toBe(OKADA_DESTINATIONS.length);
  });

  it("lets a searching ride be cancelled only during the first 20 seconds", () => {
    const created = 1_000_000;
    expect(rideProgress("requested", created, created + 5_000).canCancel).toBe(true);
    expect(
      rideProgress("requested", created, created + OKADA_SEARCH_SECONDS * 1000).canCancel,
    ).toBe(false);
  });

  it("shows the rider on the way, then arrival, and never offers cancel after the rider is found", () => {
    expect(rideProgress("assigned", 0, 60_000)).toEqual({
      label: "Your rider is on the way.",
      canCancel: false,
    });
    expect(rideProgress("completed", 0, 999_999).label).toBe("You have arrived.");
    expect(OKADA_RIDE_SECONDS).toBe(180);
  });
});
