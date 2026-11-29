import { describe, expect, it } from "vitest";
import { ARTS_CENTRE, artsFixtures, artsRoute } from "@/game/arts-centre-lot";

describe("Youth Arts Centre walking routes", () => {
  it("connects the travel spawn, entrance and courtyard destinations", () => {
    expect(artsRoute(ARTS_CENTRE.spawn, ARTS_CENTRE.porch, false)).not.toBeNull();
    for (const item of artsFixtures.courtyard) {
      expect(artsRoute(ARTS_CENTRE.spawn, item.approach, false)?.at(-1)).toEqual(item.approach);
      expect(artsRoute(item.approach, ARTS_CENTRE.porch, false)).not.toBeNull();
    }
  });

  it("connects both studios through their door openings and avoids the partitions", () => {
    for (const item of artsFixtures.interior) {
      const route = artsRoute(ARTS_CENTRE.lobby, item.approach, true);
      expect(route?.at(-1), item.label).toEqual(item.approach);
      expect(artsRoute(item.approach, ARTS_CENTRE.lobby, true)).not.toBeNull();
      expect(artsRoute(ARTS_CENTRE.lobby, [item.x, item.z], true)).toBeNull();
      if (item.kind === "workshop" || item.kind === "music") {
        expect(route?.some(([x, z]) => Math.abs(x) >= 5.5 && Math.abs(x) < 7.3 && z === -1)).toBe(
          true,
        );
      }
    }
    expect(artsRoute(ARTS_CENTRE.lobby, [0, -3.55], true)).toBeNull();
  });
});
