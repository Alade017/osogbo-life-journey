import { describe, expect, it } from "vitest";
import { POST_OFFICE, postalFixtures, postalQueue, postalRoute } from "@/game/post-office-lot";

describe("Post Office walking routes", () => {
  it("connects the arrival point, forecourt destinations, and door approach", () => {
    expect(postalRoute(POST_OFFICE.spawn, POST_OFFICE.porch, false)).not.toBeNull();
    for (const fixture of postalFixtures.courtyard) {
      expect(postalRoute(POST_OFFICE.spawn, fixture.approach, false)?.at(-1)).toEqual(
        fixture.approach,
      );
      expect(postalRoute(fixture.approach, POST_OFFICE.porch, false)).not.toBeNull();
    }
  });

  it("routes visitors from the lobby to each station without entering sorting or queue rails", () => {
    for (const fixture of postalFixtures.lobby) {
      expect(postalRoute(POST_OFFICE.lobby, fixture.approach, true)?.at(-1), fixture.label).toEqual(
        fixture.approach,
      );
      expect(postalRoute(fixture.approach, POST_OFFICE.lobby, true)).not.toBeNull();
      expect(postalRoute(POST_OFFICE.lobby, [fixture.x, fixture.z], true)).toBeNull();
    }
    expect(postalRoute(POST_OFFICE.lobby, [0, -4], true)).toBeNull();
    for (const rail of postalQueue) {
      expect(postalRoute(POST_OFFICE.lobby, [rail.x, rail.z], true)).toBeNull();
    }
  });
});
