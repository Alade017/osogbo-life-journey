import { describe, expect, it } from "vitest";
import { compoundPoint, compoundSceneObstacles, compoundStreetExit, isCompoundGateAccessClear } from "@/game/residential-compound-placement";
import { OGO_OLUWA_AREA } from "@/game/ogo-oluwa-neighborhood";
import { toWorld } from "@/game/neighborhood-model";
import { createNeighborhoodOccupancyChecker } from "@/game/authoritative-movement";

describe("compound gate access", () => {
  const bounds = { left: 0, top: 0, width: 1600, height: 1600 };
  const area = { ...OGO_OLUWA_AREA, objects: [], obstacles: [] };
  const placement = { center: { x: 800, y: 800 }, metresToScene: 26.6666666667, halfTurn: false, roadGap: 80 };
  for (const halfTurn of [false, true]) {
    it(`keeps the gate corridor clear in both directions (halfTurn=${halfTurn})`, () => {
      const plot = { ...placement, halfTurn };
      const exit = compoundStreetExit(plot);
      expect(isCompoundGateAccessClear(area, bounds, plot)).toBe(true);
      const origin = { x: 7, y: 6 };
      const free = createNeighborhoodOccupancyChecker(origin, [], compoundSceneObstacles(plot));
      const inside = compoundPoint(plot, 0, 7);
      for (let i = 0; i <= 100; i++) {
        const point = { x: inside.x + (exit.x - inside.x) * i / 100, y: inside.y + (exit.y - inside.y) * i / 100 };
        expect(free(toWorld(point, origin))).toBe(true);
      }
      expect(isCompoundGateAccessClear({ ...area, obstacles: [{ id: "blocked-gate", kind: "wall", ...exit, width: 20, height: 20 }] }, bounds, plot)).toBe(false);
    });
  }
  it("rejects a gate approach outside the available bounds", () => {
    expect(isCompoundGateAccessClear(area, { ...bounds, height: 1100 }, placement)).toBe(false);
  });
});
