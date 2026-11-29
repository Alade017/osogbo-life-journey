import { describe, expect, it } from "vitest";
import { PHARMACY, pharmacyFixtures, pharmacyRoute } from "@/game/pharmacy-lot";

describe("Community Pharmacy walking", () => {
  it("connects courtyard arrival with the porch without crossing planter beds", () => {
    expect(pharmacyRoute(PHARMACY.spawn, PHARMACY.porch, false)).not.toBeNull();
    expect(pharmacyRoute(PHARMACY.spawn, [-4.8, 7.5], false)).toBeNull();
    expect(pharmacyRoute(PHARMACY.spawn, PHARMACY.lobby, false)).toBeNull();
  });

  it("keeps every public fixture reachable from the entrance and the dispensary staff side blocked", () => {
    for (const fixture of pharmacyFixtures) {
      expect(pharmacyRoute(PHARMACY.lobby, fixture.approach, true), fixture.id).not.toBeNull();
      expect(pharmacyRoute(PHARMACY.lobby, [fixture.x, fixture.z], true)).toBeNull();
      expect(pharmacyRoute(fixture.approach, PHARMACY.lobby, true), fixture.id).not.toBeNull();
    }
    expect(pharmacyRoute(PHARMACY.lobby, [4, -3.5], true)).toBeNull();
  });
});
