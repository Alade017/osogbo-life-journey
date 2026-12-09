import { describe, expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import {
  auditOjaObaPopulationAccess,
  ojaObaPopulationFixtures,
  ojaObaPopulationNavigation,
} from "@/game/npc-population-oja-oba";
import { OJA_OBA_MARKET } from "@/game/oja-oba-market";
describe("Oja-Oba population access audit", () => {
  it("finds an actual road route without claiming a continuous entrance", () => {
    const audit = auditOjaObaPopulationAccess();
    expect(audit).not.toBeNull();
    expect(audit!.roadRoute.every(([x, z]) => town.grid.rows[z]?.[x] === "r")).toBe(true);
    expect(audit!.continuousEntranceVerified).toBe(false);
    expect(audit!.reachableStalls.length).toBeGreaterThan(0);
  });
  it("uses authored compound stalls and validates approach paths", () => {
    expect(ojaObaPopulationFixtures).toHaveLength(12);
    expect(ojaObaPopulationNavigation.canWalk(OJA_OBA_MARKET.spawn)).toBe(true);
    expect(
      ojaObaPopulationNavigation.approach(OJA_OBA_MARKET.spawn, ojaObaPopulationFixtures[0]!),
    ).not.toBeNull();
  });
});
