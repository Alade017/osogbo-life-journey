import { describe, expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import { populationRoadAccess } from "@/game/npc-population-road-access";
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
    expect(populationRoadAccess([{ ...rows[0], is_active: false }])).toEqual([]);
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
