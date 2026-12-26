import { describe, expect, it } from "vitest";
import {
  VENUE_DOUBLE_TAP_MS,
  fixtureViewActions,
  isDoubleTap,
  ringSlotFor,
} from "@/lib/venue-fixture-actions";
import { parsePlaceTimer } from "@/lib/map-place-timer";

describe("venue double tap", () => {
  it("treats two taps inside the window as a double tap", () => {
    expect(isDoubleTap(1000, 1000 + VENUE_DOUBLE_TAP_MS)).toBe(true);
    expect(isDoubleTap(1000, 1100)).toBe(true);
  });

  it("does not count a first tap, a late second tap or a backwards clock", () => {
    expect(isDoubleTap(0, 1000)).toBe(false);
    expect(isDoubleTap(1000, 1000 + VENUE_DOUBLE_TAP_MS + 1)).toBe(false);
    expect(isDoubleTap(1000, 900)).toBe(false);
  });
});

describe("object view actions", () => {
  it("places up to four actions in top, right, bottom and left order", () => {
    expect([0, 1, 2, 3].map(ringSlotFor)).toEqual(["top", "right", "bottom", "left"]);
    expect(ringSlotFor(9)).toBe("top");
  });

  it("returns the configured actions for a venue object and nothing for others", () => {
    expect(fixtureViewActions("civic-court", "local-counter")).toHaveLength(1);
    expect(fixtureViewActions("civic-court", "shared-table")).toEqual([]);
    expect(fixtureViewActions("unknown-venue", "local-counter")).toEqual([]);
  });
});

describe("parsePlaceTimer", () => {
  it("reads a running timed activity from the character", () => {
    expect(
      parsePlaceTimer({
        landmark_id: "civic-court",
        action_id: "court-ask-clerk",
        label: "Speak with a public clerk",
        ends_at: "2026-12-10T05:10:00.000Z",
        time_cost: 10,
      }),
    ).toEqual({
      landmark_id: "civic-court",
      action_id: "court-ask-clerk",
      label: "Speak with a public clerk",
      ends_at: "2026-12-10T05:10:00.000Z",
    });
  });

  it("returns null when there is no timer or it is malformed", () => {
    expect(parsePlaceTimer(null)).toBeNull();
    expect(parsePlaceTimer([])).toBeNull();
    expect(parsePlaceTimer({ landmark_id: "civic-court" })).toBeNull();
  });
});
