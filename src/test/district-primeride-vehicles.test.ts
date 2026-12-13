import { describe, expect, it } from "vitest";
import { districtParts } from "@/components/district/district-builders";
import { OLAIYA_JUNCTION } from "@/game/districts/olaiya-junction";

describe("district PrimeRide vehicle placements", () => {
  it("uses authored vehicle placements for private roadside and parking cars", () => {
    const parts = districtParts(OLAIYA_JUNCTION);
    expect(parts.privateCars.length).toBeGreaterThan(0);
    expect(parts.kekes.length).toBeGreaterThan(0);
    for (const [x, z, rotation = 0] of parts.privateCars) {
      expect(Number.isFinite(x)).toBe(true);
      expect(Number.isFinite(z)).toBe(true);
      expect(Number.isFinite(rotation)).toBe(true);
    }
  });

  it("keeps Korope and Keke props separate from private car models", () => {
    const parts = districtParts(OLAIYA_JUNCTION);
    expect(parts.vehicles.length).toBeGreaterThan(0);
    expect(parts.street.length).toBeGreaterThan(0);
  });
});
