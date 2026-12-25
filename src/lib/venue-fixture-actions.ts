/** View actions an object in a venue can show when tapped. Each one takes a cardinal slot in order. */
export type FixtureViewAction = { id: string; label: string; text: string; icon?: string };

export type FixtureRingSlot = "top" | "right" | "bottom" | "left";

const RING_SLOTS: readonly FixtureRingSlot[] = ["top", "right", "bottom", "left"];

/** Venue slug -> fixture id -> view actions. Keep at most four per object, one per cardinal slot. */
const FIXTURE_VIEW_ACTIONS: Record<string, Record<string, readonly FixtureViewAction[]>> = {
  "civic-court": {
    "local-counter": [
      { id: "inspect", label: "Inspect", text: "A simple neighborhood service point." },
    ],
  },
  "community-clinic": {
    "clinic-reception": [
      {
        id: "ask-visit",
        label: "Ask about a visit",
        icon: "🩺",
        text: "Visits are checked in and followed in the clinic visit panel below the scene.",
      },
    ],
    "clinic-seats": [
      {
        id: "sit",
        label: "Sit and wait",
        icon: "🪑",
        text: "You take a seat in the waiting area.",
      },
    ],
    "clinic-care": [
      {
        id: "look",
        label: "Look at the station",
        icon: "🧰",
        text: "The treatment station is kept ready for patients.",
      },
    ],
  },
};

/** Two taps on the floor within this window open the venue's activities. */
export const VENUE_DOUBLE_TAP_MS = 350;

const NO_VIEW_ACTIONS: readonly FixtureViewAction[] = [];

/** Returns the same array each time, so memoised furniture does not re-render on every selection. */
export function fixtureViewActions(
  venueSlug: string,
  fixtureId: string,
): readonly FixtureViewAction[] {
  return FIXTURE_VIEW_ACTIONS[venueSlug]?.[fixtureId] ?? NO_VIEW_ACTIONS;
}

export function ringSlotFor(index: number): FixtureRingSlot {
  return RING_SLOTS[index] ?? "top";
}

/** True when the second tap lands within the double-tap window after the first. */
export function isDoubleTap(previousTapMs: number, nowMs: number): boolean {
  if (previousTapMs <= 0) return false;
  const gap = nowMs - previousTapMs;
  return gap >= 0 && gap <= VENUE_DOUBLE_TAP_MS;
}
