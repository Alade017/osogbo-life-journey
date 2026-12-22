import { describe, expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import {
  findTownPedestrianRoute,
  populationRoadAccess,
} from "@/game/npc-population-road-access";
import { neighborhoodAreaForSlug } from "@/game/neighborhood-model";
import { TOWN_TILE_SIZE, townAnchorForSlug } from "@/game/town-neighborhood";
import { INITIAL_GAME_TIME, advanceGameTime } from "@/lib/game-time";
import { createPopulationRuntime, advancePopulationRuntime } from "@/game/npc-population-runtime";

describe("population access and planning mode", () => {
  it("only discovers road frontage for active authored locations", () => {
    const rows = [{ id: "market", slug: "fish-market", is_active: true, map_x: 20, map_y: 20 }];
    const access = populationRoadAccess(rows);
    expect(access).toHaveLength(1);
    expect(access[0]!.roadCells.length).toBeGreaterThan(0);
    expect(access[0]!.roadCells.every(([x, z]) => town.grid.rows[z]?.[x] === "r")).toBe(true);
    expect(access[0]!.entranceVerified).toBe(false);
    expect(access[0]!.neighborhoodApproachVerified).toBe(
      access[0]!.neighborhoodApproach !== null,
    );
    if (access[0]!.neighborhoodApproach) {
      const { pedestrianRoute, approachCell, approachPoint, exteriorRoadCell } =
        access[0]!.neighborhoodApproach;
      const anchor = townAnchorForSlug(access[0]!.locationSlug)!.grid!;
      expect(approachPoint).toEqual({
        x: 320 + (approachCell[0] - anchor.x) * TOWN_TILE_SIZE,
        y: 300 + (approachCell[1] - anchor.z) * TOWN_TILE_SIZE,
      });
      const obstacles = neighborhoodAreaForSlug(access[0]!.locationSlug).obstacles ?? [];
      expect(
        pedestrianRoute.every(([x, z]) => {
          const point = {
            x: 320 + (x - anchor.x) * TOWN_TILE_SIZE,
            y: 300 + (z - anchor.z) * TOWN_TILE_SIZE,
          };
          return !obstacles.some(
            (obstacle) =>
              Math.abs(point.x - obstacle.x) < (obstacle.width ?? 0) / 2 + 18 &&
              Math.abs(point.y - obstacle.y) < (obstacle.height ?? 0) / 2 + 18,
          );
        }),
      ).toBe(true);
      expect(pedestrianRoute[0]).toEqual(exteriorRoadCell);
      expect(pedestrianRoute[pedestrianRoute.length - 1]).toEqual(approachCell);
      expect(
        pedestrianRoute.slice(1).every((cell, index) => {
          const previous = pedestrianRoute[index]!;
          return Math.abs(cell[0] - previous[0]) + Math.abs(cell[1] - previous[1]) === 1;
        }),
      ).toBe(true);
    }
    expect(populationRoadAccess([{ ...rows[0], is_active: false }])).toEqual([]);
  });

  it("finds a continuous pedestrian path around a blocked cell", () => {
    const route = findTownPedestrianRoute({
      rows: ["ggggg", "ggggg", "rgggg", "ggggg", "ggggg"],
      start: [0, 2],
      end: [4, 2],
      anchor: { x: 2, z: 2 },
      blocked: ([x, z]) => x === 2 && z === 2,
    });
    expect(route?.[0]).toEqual([0, 2]);
    expect(route?.[route.length - 1]).toEqual([4, 2]);
    expect(route).not.toContainEqual([2, 2]);
    expect(
      route?.slice(1).every((cell, index) => {
        const previous = route[index]!;
        return Math.abs(cell[0] - previous[0]) + Math.abs(cell[1] - previous[1]) === 1;
      }),
    ).toBe(true);
  });

  it("rejects routes through water and outside the authored neighborhood window", () => {
    expect(
      findTownPedestrianRoute({
        rows: ["ggggg", "wwwww", "rgggg", "ggggg", "ggggg"],
        start: [0, 2],
        end: [4, 0],
        anchor: { x: 2, z: 2 },
      }),
    ).toBeNull();
    expect(
      findTownPedestrianRoute({
        rows: ["ggggggg", "ggggggg", "rgggggg", "ggggggg", "ggggggg"],
        start: [0, 2],
        end: [6, 2],
        anchor: { x: 2, z: 2 },
      }),
    ).toBeNull();
  });

  it("keeps needs and balances unchanged in planning-only mode", () => {
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const next = advancePopulationRuntime(state, advanceGameTime(state.time, 15), {
      planningOnly: true,
      isActive: () => true,
      environmentAt: () => ({
        weather: "sunny",
        events: [],
        closedLocationSlugs: new Set(),
        unsafeDistrictIds: new Set(),
      }),
    });
    expect(next.agents[0]!.needs).toBe(state.agents[0]!.needs);
    expect(next.agents[0]!.budget).toBe(state.agents[0]!.budget);
    expect(next.agents.every((agent) => agent.location === null)).toBe(true);
  });
});
