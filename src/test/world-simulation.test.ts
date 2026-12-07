import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import {
  adjustedTripMinutes,
  dayPhaseAt,
  districtOutageWindow,
  districtPowerOutageAt,
  trafficAt,
  travelConditionAdjustment,
  weatherForDay,
} from "@/lib/world-simulation";

describe("deterministic Osogbo world conditions", () => {
  it("derives lighting phases directly from the simulation clock", () => {
    expect(dayPhaseAt({ ...INITIAL_GAME_TIME, hour: 5, minute: 30 })).toBe("sunrise");
    expect(dayPhaseAt({ ...INITIAL_GAME_TIME, hour: 12 })).toBe("day");
    expect(dayPhaseAt({ ...INITIAL_GAME_TIME, hour: 17, minute: 30 })).toBe("sunset");
    expect(dayPhaseAt({ ...INITIAL_GAME_TIME, hour: 22 })).toBe("night");
  });

  it("keeps weather deterministic across reloads and its SQL seed schedule", () => {
    for (let day = 1; day < 40; day++) {
      expect(weatherForDay(day)).toBe(weatherForDay(day));
      expect(weatherForDay(day)).toBe(weatherForDay(day, 1107));
    }
    expect(weatherForDay(15)).toBe("heavy-rain");
    expect(weatherForDay(14)).toBe("sunny");
  });

  it("adds exactly one predictable traffic and weather adjustment to travel time", () => {
    const rush = { ...INITIAL_GAME_TIME, hour: 8, weekday: 1 };
    expect(trafficAt(rush)).toBe("heavy");
    expect(travelConditionAdjustment("car", rush, "heavy-rain")).toMatchObject({
      traffic: "heavy",
      minutesMultiplier: 1.45,
    });
    expect(adjustedTripMinutes(10, "car", rush)).toBe(14);
    expect(adjustedTripMinutes(10, "walking", { ...rush, day: 14, hour: 11 })).toBe(10);
  });

  it("gives every district its own 30-minute cut each day with no overlaps", () => {
    for (const day of [1, 2, 3, 9, 40]) {
      const windows = Array.from({ length: 10 }, (_, index) =>
        districtOutageWindow(index + 1, day),
      );
      const starts = new Set(windows.map((w) => w.start));
      expect(starts.size).toBe(10);
      const sorted = [...windows].sort((a, b) => a.start - b.start);
      for (let i = 1; i < sorted.length; i++) {
        expect(sorted[i]!.start).toBeGreaterThanOrEqual(sorted[i - 1]!.end);
      }
      expect(sorted[0]!.start).toBeGreaterThanOrEqual(17 * 60);
      expect(sorted[9]!.end).toBeLessThanOrEqual(22 * 60);
    }
  });

  it("runs short power outages on a fixed in-game schedule", () => {
    const window = districtOutageWindow(1, 5);
    expect(window.end - window.start).toBe(30);
    const inside = {
      ...INITIAL_GAME_TIME,
      day: 5,
      hour: Math.floor(window.start / 60),
      minute: window.start % 60,
    };
    expect(districtPowerOutageAt(1, inside)).toBe(true);
    expect(districtPowerOutageAt(1, { ...inside, minute: 0, hour: 0 })).toBe(false);
  });
});
