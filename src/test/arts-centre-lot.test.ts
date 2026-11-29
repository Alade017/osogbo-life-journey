import { describe, expect, it } from "vitest";
import {
  ARTS_CENTRE,
  ARTS_FOOT_CLEARANCE,
  artsFixtures,
  artsRoute,
  artsStairPath,
  type ArtsArea,
} from "@/game/arts-centre-lot";

describe("Youth Arts Centre walking routes", () => {
  it("connects the courtyard, exhibits, and studios to their respective entrances", () => {
    const entrances: Record<ArtsArea, readonly [number, number]> = {
      courtyard: ARTS_CENTRE.spawn,
      gallery: ARTS_CENTRE.lobby,
      studios: ARTS_CENTRE.upperLanding,
    };
    for (const area of ["courtyard", "gallery", "studios"] as const) {
      for (const item of artsFixtures[area]) {
        const route = artsRoute(entrances[area], item.approach, area);
        expect(route?.at(-1), item.label).toEqual(item.approach);
        expect(artsRoute(item.approach, entrances[area], area), item.label).not.toBeNull();
        expect(artsRoute(entrances[area], [item.x, item.z], area)).toBeNull();
      }
    }
    expect(artsRoute(ARTS_CENTRE.spawn, ARTS_CENTRE.porch, "courtyard")).not.toBeNull();
    expect(artsRoute(ARTS_CENTRE.lobby, ARTS_CENTRE.stairFoot, "gallery")).not.toBeNull();
  });

  it("ends the staircase on the upper landing and keeps floor walks out of the stairwell", () => {
    const [x, y, z] = artsStairPath.at(-1)!;
    expect([x, z]).toEqual(ARTS_CENTRE.upperLanding);
    expect(y).toBeCloseTo(ARTS_CENTRE.upperHeight + ARTS_FOOT_CLEARANCE);
    expect(artsRoute(ARTS_CENTRE.upperLanding, [4.5, 0], "studios")).toBeNull();
    expect(artsRoute(ARTS_CENTRE.upperLanding, [0, -3.55], "studios")).toBeNull();
    expect(artsRoute(ARTS_CENTRE.lobby, [7.5, 0], "gallery")).toBeNull();
  });
});
