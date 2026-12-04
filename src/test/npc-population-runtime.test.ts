import { describe, expect, it } from "vitest";
import { advanceGameTime, INITIAL_GAME_TIME } from "@/lib/game-time";
import { buildNpcPopulation } from "@/game/npc-population";
import { createPopulationRuntime, advancePopulationRuntime } from "@/game/npc-population-runtime";
import type { PopulationRuntimeInputs } from "@/game/npc-population-runtime";

const inputs: PopulationRuntimeInputs = {
  isActive: () => true,
  environmentAt: () => ({ weather: "sunny", events: [], closedLocationSlugs: new Set(), unsafeDistrictIds: new Set() }),
};
describe("population runtime", () => {
  it("creates one state per generated identity and excludes authored actors", () => {
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME, buildNpcPopulation(500));
    expect(state.agents).toHaveLength(489);
    expect(new Set(state.agents.map(agent => agent.identity.id)).size).toBe(489);
  });
  it("updates needs and intentions without inventing payments or activity completion", () => {
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const next = advancePopulationRuntime(state, advanceGameTime(state.time, 15), inputs);
    expect(next.agents[0]!.needs.hunger).toBeLessThan(state.agents[0]!.needs.hunger);
    expect(next.agents[0]!.budget).toBe(state.agents[0]!.budget);
    expect(next.agents.every(agent => agent.decision !== undefined)).toBe(true);
    expect(advancePopulationRuntime(next, next.time, inputs)).toBe(next);
  });
  it("bounds catch-up and does not reverse need decay on clock corrections", () => {
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const next = advancePopulationRuntime(state, advanceGameTime(state.time, 1440), inputs);
    expect(next.agents[0]!.needs.hunger).toBeCloseTo(state.agents[0]!.needs.hunger - 5);
    const corrected = advancePopulationRuntime(next, state.time, inputs);
    expect(corrected.agents[0]!.needs).toBe(next.agents[0]!.needs);
  });
  it("does not plan movement into explicitly unsafe districts", () => {
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const next = advancePopulationRuntime(state, advanceGameTime(state.time, 5), {
      ...inputs, environmentAt: () => ({ ...inputs.environmentAt(state.time), unsafeDistrictIds: new Set(state.agents.map(agent => agent.identity.homeDistrictId!)) }),
    });
    expect(next.agents.every(agent => !agent.destination || !state.agents.some(other => other.identity.homeDistrictId === agent.destination?.districtId))).toBe(true);
  });
});
