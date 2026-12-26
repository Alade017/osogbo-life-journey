import { describe, expect, it } from "vitest";
import {
  verifyCommuteShift,
  verifyJobCommute,
  type CommuteShiftRow,
  type JobCommuteRow,
} from "../../multiplayer/commute-verification.ts";

const expected = { characterId: "char-1", locationId: "loc-1" };
const active: CommuteShiftRow = {
  id: "shift-1",
  character_id: "char-1",
  location_id: "loc-1",
  status: "active",
};

describe("verifyCommuteShift", () => {
  it("accepts an active shift for this character in this neighbourhood", () => {
    expect(verifyCommuteShift(active, expected)).toEqual({ ok: true });
  });

  it("refuses a missing shift", () => {
    expect(verifyCommuteShift(null, expected).ok).toBe(false);
  });

  it("refuses another character's shift with the same message as a missing one", () => {
    const other = verifyCommuteShift({ ...active, character_id: "char-2" }, expected);
    const missing = verifyCommuteShift(null, expected);
    expect(other).toEqual(missing);
  });

  it("refuses a completed or cancelled shift", () => {
    expect(verifyCommuteShift({ ...active, status: "completed" }, expected)).toEqual({
      ok: false,
      reason: "This shift is no longer active.",
    });
    expect(verifyCommuteShift({ ...active, status: "cancelled" }, expected).ok).toBe(false);
  });

  it("refuses a shift that belongs to a different neighbourhood", () => {
    expect(verifyCommuteShift({ ...active, location_id: "loc-2" }, expected)).toEqual({
      ok: false,
      reason: "Your shift is in a different neighbourhood.",
    });
  });
});

describe("verifyJobCommute", () => {
  const job = (overrides: Partial<NonNullable<JobCommuteRow["jobs"]>> = {}): JobCommuteRow => ({
    is_current: true,
    jobs: {
      location_id: "district-1",
      shift_start_hour: 8,
      shift_end_hour: 17,
      is_available: true,
      career_path_slug: "tech",
      ...overrides,
    },
  });

  it("allows a walk to work during shift hours in the same neighbourhood", () => {
    expect(verifyJobCommute(job(), 9, "district-1")).toEqual({ ok: true });
  });

  it("refuses outside shift hours, with the start time", () => {
    expect(verifyJobCommute(job(), 7, "district-1")).toEqual({
      ok: false,
      reason: "Work starts at 8:00.",
    });
    expect(verifyJobCommute(job(), 17, "district-1").ok).toBe(false);
  });

  it("refuses without a career job, a closed workplace, or another neighbourhood", () => {
    expect(verifyJobCommute(null, 9, "district-1").ok).toBe(false);
    expect(verifyJobCommute(job({ career_path_slug: null }), 9, "district-1").ok).toBe(false);
    expect(verifyJobCommute(job({ is_available: false }), 9, "district-1").ok).toBe(false);
    expect(verifyJobCommute(job(), 9, "district-2").ok).toBe(false);
  });
});
