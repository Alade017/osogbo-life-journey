import { describe, expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import { isIndependentMapDestination, resolveMapDestination } from "@/components/map/map-location-consolidation";

describe("Fuel & Go map consolidation", () => {
  it.each(["olaiya-fuel-pumps", "olaiya-mini-mart"])("retains %s as an internal facility", (id) => {
    expect(town.landmarks.some(place => place.id === id)).toBe(true);
    expect(isIndependentMapDestination(id)).toBe(false);
    expect(resolveMapDestination(id)).toBe("fuel-and-go");
  });
  it("keeps the parent and unrelated businesses visible", () => {
    for (const id of ["fuel-and-go", "olaiya-vulcanizer", "meridian-bank"]) {
      expect(isIndependentMapDestination(id)).toBe(true);
      expect(resolveMapDestination(id)).toBe(id);
    }
    expect(town.landmarks.some(place => place.id === "fuel-and-go")).toBe(true);
  });
});
