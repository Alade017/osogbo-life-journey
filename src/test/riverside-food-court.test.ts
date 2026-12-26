import { describe, expect, it } from "vitest";
import {
  canWalkAtRiverside,
  riverside,
  riversideBooths,
  riversideCounters,
  riversideHallTables,
  riversidePergolaTables,
  riversidePlanters,
  riversideRoute,
  riversideStops,
  riversideUmbrellas,
} from "@/game/riverside-food-court";

describe("Riverside Food Court navigation", () => {
  it("connects arrival and every deck stop to the entrance", () => {
    expect(riversideRoute("deck", riverside.spawn, riverside.deckDoor)).not.toBeNull();
    for (const { point, label } of riversideStops.deck) {
      expect(riversideRoute("deck", riverside.deckDoor, point), label).not.toBeNull();
      expect(riversideRoute("deck", point, riverside.deckDoor), label).not.toBeNull();
    }
  });

  it("connects all vendor approaches and dining stops to each other and to the exit", () => {
    const points = [riverside.hallDoor, ...riversideStops.hall.map(({ point }) => point)];
    for (const from of points) {
      for (const to of points) {
        expect(riversideRoute("hall", from, to)).not.toBeNull();
      }
    }
  });

  it("keeps the individual seating approaches reachable", () => {
    for (const { x, z } of riversideUmbrellas) {
      expect(riversideRoute("deck", riverside.deckDoor, [x, z + 1.85])).not.toBeNull();
    }
    for (const { x, z } of riversidePergolaTables) {
      expect(
        riversideRoute("deck", riverside.deckDoor, [x - Math.sign(x) * 1.72, z]),
      ).not.toBeNull();
    }
    for (const { x, z, width } of riversideHallTables) {
      expect(riversideRoute("hall", riverside.hallDoor, [x + width / 2 + 0.65, z])).not.toBeNull();
    }
    for (const { x, z, width } of riversideBooths) {
      expect(riversideRoute("hall", riverside.hallDoor, [x - width / 2 - 0.65, z])).not.toBeNull();
    }
  });

  it("blocks the river, walls, kitchen and furniture footprints", () => {
    expect(canWalkAtRiverside("deck", [0, riverside.deckDepth + 1])).toBe(false);
    expect(canWalkAtRiverside("deck", [riverside.deckWidth / 2, 5])).toBe(false);
    expect(canWalkAtRiverside("hall", [0, -10])).toBe(false);
    for (const { x, z } of [...riversideUmbrellas, ...riversidePlanters]) {
      expect(canWalkAtRiverside("deck", [x, z])).toBe(false);
    }
    for (const { x, z } of [...riversideCounters, ...riversideHallTables, ...riversideBooths]) {
      expect(canWalkAtRiverside("hall", [x, z])).toBe(false);
    }
  });
});
