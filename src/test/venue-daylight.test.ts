import { describe, expect, it } from "vitest";
import { venueDaylightAt } from "@/components/3d/VenueDaylight";

describe("venueDaylightAt", () => {
  it("is full day at noon", () => {
    const noon = venueDaylightAt(12, 0);
    expect(noon.isNight).toBe(false);
    expect(noon.day).toBeCloseTo(1, 1);
  });

  it("is night at 23:00", () => {
    expect(venueDaylightAt(23, 0).isNight).toBe(true);
  });
});
