import { describe, expect, it } from "vitest";
import {
  LIBRARY,
  LIBRARY_FOOT_CLEARANCE,
  libraryFixtures,
  libraryRoute,
  libraryStairs,
} from "@/game/library-lot";

describe("Old Town Library walking routes", () => {
  it("connects arrival to the entrance and keeps planters and parking off the walkable lot", () => {
    expect(libraryRoute(LIBRARY.spawn, LIBRARY.porch, "courtyard")?.at(-1)).toEqual(LIBRARY.porch);
    expect(libraryRoute(LIBRARY.spawn, [-5.5, 9.2], "courtyard")).toBeNull();
    expect(libraryRoute(LIBRARY.spawn, [10.8, 6.3], "courtyard")).toBeNull();
  });

  it("connects the lobby, both stair landings, and every fixture approach in both directions", () => {
    expect(libraryRoute(LIBRARY.lobby, LIBRARY.stairFoot, "reading hall")).not.toBeNull();
    for (const area of ["reading hall", "archives"] as const) {
      const origin = area === "archives" ? LIBRARY.upperLanding : LIBRARY.lobby;
      for (const fixture of libraryFixtures[area]) {
        expect(libraryRoute(origin, fixture.approach, area), fixture.id).not.toBeNull();
        expect(libraryRoute(fixture.approach, origin, area), fixture.id).not.toBeNull();
        expect(libraryRoute(origin, [fixture.x, fixture.z], area), fixture.id).toBeNull();
      }
    }
    const [x, y, z] = libraryStairs.at(-1)!;
    expect([x, z]).toEqual(LIBRARY.upperLanding);
    expect(y).toBeCloseTo(LIBRARY.upperHeight + LIBRARY_FOOT_CLEARANCE);
    expect(libraryRoute(LIBRARY.upperLanding, [-1.82, 3.5], "archives")).toBeNull();
  });
});
