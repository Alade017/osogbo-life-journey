import { describe, expect, it } from "vitest";
import { roadAccidentNotice, type RoadAccidentStatus } from "@/lib/road-accident";

const injuredAt = Date.parse("2026-12-31T06:00:00Z");
const status: RoadAccidentStatus = {
  id: "a1",
  injuredAt,
  arriveAt: injuredAt + 15_000,
  departAt: injuredAt + 25_000,
  clinicAt: injuredAt + 50_000,
  treated: false,
};
const at = (seconds: number) => injuredAt + seconds * 1000;

describe("roadAccidentNotice", () => {
  it("shows nothing without an accident", () => {
    expect(roadAccidentNotice(null, at(5))).toBeNull();
  });

  it("walks the player through the ambulance timeline", () => {
    expect(roadAccidentNotice(status, at(5))?.title).toBe("You were hurt in an accident");
    expect(roadAccidentNotice(status, at(20))?.title).toBe("The rescue team is treating you");
    expect(roadAccidentNotice(status, at(30))?.title).toBe("On the way to the clinic");
    expect(roadAccidentNotice(status, at(60))?.title).toBe("Treated and discharged");
  });

  it("reports the health gain once treated", () => {
    const treated = { ...status, treated: true };
    expect(roadAccidentNotice(treated, at(60))?.detail).toMatch(/health/);
  });

  it("drops the notice after the outcome window", () => {
    expect(roadAccidentNotice(status, at(159))).not.toBeNull();
    expect(roadAccidentNotice(status, at(160))).toBeNull();
  });
});
