import { describe, expect, it } from "vitest";
import { buildDaySlots, lagosDate, lagosInstant } from "@/lib/party-slots";

// 2026-12-17 20:00 UTC is 21:00 in Lagos.
const evening = new Date("2026-12-17T20:00:00Z");
const centre = { opening_hour: 8, closing_hour: 24 };

describe("event centre start times (Lagos time)", () => {
  it("resolves the Lagos calendar date, not the UTC one", () => {
    // 23:30 UTC is already 00:30 on the 18th in Lagos.
    expect(lagosDate(new Date("2026-12-17T23:30:00Z"))).toEqual({
      year: 2026,
      month: 11,
      day: 18,
    });
  });

  it("maps a Lagos hour to the right instant", () => {
    expect(lagosInstant({ year: 2026, month: 11, day: 18 }, 8).toISOString()).toBe(
      "2026-12-18T07:00:00.000Z",
    );
  });

  it("offers a start every hour from opening until three hours before closing", () => {
    const slots = buildDaySlots({ ...centre, dayOffset: 1, now: evening, events: [] });
    expect(slots).toHaveLength(14);
    expect(slots[0]!.start.toISOString()).toBe("2026-12-18T07:00:00.000Z");
    expect(slots.at(-1)!.end.toISOString()).toBe("2026-12-18T23:00:00.000Z");
  });

  it("returns no slots for a venue without booking hours", () => {
    expect(
      buildDaySlots({
        opening_hour: null,
        closing_hour: null,
        dayOffset: 0,
        now: evening,
        events: [],
      }),
    ).toEqual([]);
  });

  it("marks any start that overlaps a scheduled party as booked", () => {
    const events = [
      {
        starts_at: "2026-12-18T13:00:00Z",
        ends_at: "2026-12-18T16:00:00Z",
        status: "scheduled",
      },
    ];
    const byHour = new Map(
      buildDaySlots({ ...centre, dayOffset: 1, now: evening, events }).map((slot) => [
        slot.start.getUTCHours() + 1,
        slot.state,
      ]),
    );
    // The party runs 14:00-17:00 Lagos. Any start whose 3 hours reach into it is booked.
    expect(byHour.get(12)).toBe("booked");
    expect(byHour.get(14)).toBe("booked");
    expect(byHour.get(16)).toBe("booked");
    // A start at 17:00 begins exactly when the party ends, so it is free.
    expect(byHour.get(17)).toBe("open");
  });

  it("ignores cancelled parties", () => {
    const events = [
      {
        starts_at: "2026-12-18T13:00:00Z",
        ends_at: "2026-12-18T16:00:00Z",
        status: "cancelled",
      },
    ];
    const slots = buildDaySlots({ ...centre, dayOffset: 1, now: evening, events });
    expect(slots.every((slot) => slot.state === "open")).toBe(true);
  });

  it("marks earlier starts as passed today", () => {
    const slots = buildDaySlots({ ...centre, dayOffset: 0, now: evening, events: [] });
    expect(slots.find((slot) => slot.start.getUTCHours() === 7)!.state).toBe("passed");
    expect(slots.some((slot) => slot.state === "open")).toBe(false);
  });

  it("marks starts beyond the 24-hour lead as too late", () => {
    // 08:00 Lagos on the 17th: the 24-hour lead reaches exactly 08:00 on the 18th.
    const morning = new Date("2026-12-17T07:00:00Z");
    const tomorrow = buildDaySlots({ ...centre, dayOffset: 1, now: morning, events: [] });
    expect(
      tomorrow.find((slot) => slot.start.toISOString() === "2026-12-18T07:00:00.000Z")!.state,
    ).toBe("open");
    expect(
      tomorrow.find((slot) => slot.start.toISOString() === "2026-12-18T08:00:00.000Z")!.state,
    ).toBe("too-late");
  });
});
