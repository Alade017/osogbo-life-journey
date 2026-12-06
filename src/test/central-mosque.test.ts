import { describe, expect, it } from "vitest";
import {
  CENTRAL_MOSQUE_SLUG,
  centralMosque,
  mosqueAreaNavigation,
  mosqueStops,
} from "@/game/central-mosque";
import { getWorshipLayout } from "@/game/worship-layouts";
import { worshipNavigation } from "@/game/worship-navigation";
import { prayersFor } from "@/game/worship-schedule";

describe("Oja-Oba Central Mosque", () => {
  it("connects the courtyard and upper floor to all their walkable destinations", () => {
    for (const [area, spawn] of [
      ["court", centralMosque.courtSpawn],
      ["mezzanine", centralMosque.stair.mezzanine],
    ] as const) {
      const navigation = mosqueAreaNavigation(area);
      if (area === "court")
        expect(navigation.route(spawn, centralMosque.entrance.court)).not.toBeNull();
      for (const stop of mosqueStops[area]) {
        expect(navigation.route(spawn, stop.point)?.at(-1), stop.label).toEqual(stop.point);
        expect(navigation.route(stop.point, spawn)?.at(-1), stop.label).toEqual(spawn);
      }
    }
  });

  it("reaches the prayer position, shoe rack, ablution area and stair from the entrance", () => {
    const layout = getWorshipLayout(CENTRAL_MOSQUE_SLUG)!;
    const navigation = worshipNavigation(layout);
    expect(prayersFor(CENTRAL_MOSQUE_SLUG)).toHaveLength(5);
    expect(navigation.route(layout.spawn, navigation.prayerTarget!)).not.toBeNull();
    for (const stop of mosqueStops.hall) {
      expect(navigation.route(layout.spawn, stop.point)?.at(-1), stop.label).toEqual(stop.point);
      expect(navigation.route(stop.point, centralMosque.stair.hall)?.at(-1)).toEqual(
        centralMosque.stair.hall,
      );
    }
    expect(
      navigation.canWalk([centralMosque.ablutionDivider.x, centralMosque.ablutionDivider.z]),
    ).toBe(false);
  });
});
