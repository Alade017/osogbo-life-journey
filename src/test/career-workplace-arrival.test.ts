import { describe, expect, it } from "vitest";
import { canUseWorkplaceEntrance, workplaceApproachHref } from "@/game/career-workplace-arrival";

describe("career workplace arrival", () => {
  it("does not treat district arrival as physical entrance arrival", () => {
    expect(canUseWorkplaceEntrance("work", true)).toBe(false);
    expect(canUseWorkplaceEntrance("work", true, { locationId: "other", atEntrance: true })).toBe(false);
    expect(canUseWorkplaceEntrance("work", true, { locationId: "work", atEntrance: false })).toBe(false);
    expect(canUseWorkplaceEntrance("work", true, { locationId: "work", atEntrance: true })).toBe(true);
  });
  it("preserves location-level access where no physical work entrance exists", () => {
    expect(canUseWorkplaceEntrance("work", false)).toBe(true);
  });
  it("creates a location-bound approach request, not a shift command", () => {
    expect(workplaceApproachHref("cedar-bank")).toBe("/neighborhood?workplace=cedar-bank");
  });
});
