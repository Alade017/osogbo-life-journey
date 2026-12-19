import { describe, expect, it } from "vitest";
import { advanceGameTime, INITIAL_GAME_TIME } from "@/lib/game-time";
import { buildNpcPopulation } from "@/game/npc-population";
import { createPopulationRuntime, advancePopulationRuntime } from "@/game/npc-population-runtime";
import type { PopulationRuntimeInputs } from "@/game/npc-population-runtime";

const inputs: PopulationRuntimeInputs = {
  isActive: () => true,
  environmentAt: () => ({
    weather: "sunny",
    events: [],
    closedLocationSlugs: new Set(),
    unsafeDistrictIds: new Set(),
  }),
};
describe("population runtime", () => {
  it("creates one state per generated identity and excludes authored actors", () => {
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME, buildNpcPopulation(500));
    expect(state.agents).toHaveLength(489);
    expect(new Set(state.agents.map((agent) => agent.identity.id)).size).toBe(489);
  });
  it("hydrates NPC budgets from the household persistence snapshot", () => {
    const initial = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const first = initial.agents[0]!;
    const persistedBudgets = initial.agents.map((agent) =>
      agent.identity.id === first.identity.id
        ? { ...agent.budget, cash: agent.budget.cash + 12_345 }
        : agent.budget,
    );
    const restored = createPopulationRuntime(
      "player",
      INITIAL_GAME_TIME,
      undefined,
      persistedBudgets,
    );
    expect(restored.agents[0]!.budget.cash).toBe(first.budget.cash + 12_345);
  });
  
  it("hydrates NPC-owned goods and shop stock reservations from persistence", () => {
    const initial = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const first = initial.agents[0]!;
    const persistedInventories = initial.agents.map((agent) => ({
      npcId: agent.identity.id,
      items: agent.identity.id === first.identity.id ? [{
        itemId: "item-bucket", name: "Household Bucket", quantity: 2, maxStack: 10, stackable: true,
      }] : [],
    }));
    const stockPurchases = [{ offerId: "shop-offer-1", quantity: 3 }];
    const restored = createPopulationRuntime(
      "player", INITIAL_GAME_TIME, undefined, undefined, persistedInventories, stockPurchases,
    );
    expect(restored.agents[0]!.ownedItems).toEqual(persistedInventories[0]!.items);
    expect(restored.npcShopStockPurchases).toEqual(stockPurchases);
  });

  it("updates needs and intentions without inventing payments or activity completion", () => {
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const next = advancePopulationRuntime(state, advanceGameTime(state.time, 15), inputs);
    expect(next.agents[0]!.needs.hunger).toBeLessThan(state.agents[0]!.needs.hunger);
    expect(next.agents[0]!.budget).toBe(state.agents[0]!.budget);
    expect(next.agents.every((agent) => agent.decision !== undefined)).toBe(true);
    expect(advancePopulationRuntime(next, next.time, inputs)).toBe(next);
  });
  it("keeps needs stable while execution adapters are not enabled", () => {
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const next = advancePopulationRuntime(state, advanceGameTime(state.time, 60), {
      ...inputs,
      planningOnly: true,
    });
    expect(next.agents.map((agent) => agent.needs)).toEqual(
      state.agents.map((agent) => agent.needs),
    );
    expect(next.agents.every((agent) => agent.decision !== undefined)).toBe(true);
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
      ...inputs,
      environmentAt: () => ({
        ...inputs.environmentAt(state.time),
        unsafeDistrictIds: new Set(state.agents.map((agent) => agent.identity.homeDistrictId!)),
      }),
    });
    expect(
      next.agents.every(
        (agent) =>
          !agent.destination ||
          !state.agents.some(
            (other) => other.identity.homeDistrictId === agent.destination?.districtId,
          ),
      ),
    ).toBe(true);
  });
});

describe("activity location validation", () => {
  it("does not recover needs while stationary at the wrong destination", () => {
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = state.agents[0]!;
    const home = {
      kind: "district",
      districtId: agent.identity.homeDistrictId!,
      locationSlug: null,
      landmarkId: null,
    } as const;
    const target = {
      kind: "venue",
      districtId: home.districtId,
      locationSlug: "food",
      landmarkId: "food",
    } as const;
    const next = advancePopulationRuntime(
      {
        ...state,
        agents: [
          {
            ...agent,
            destination: target,
            effectiveDecision: { activity: "eat", place: "home", reason: "hunger", startedAt: 480 },
            location: { endpoint: { destination: home, accessCell: [0, 0] }, journey: null },
          },
        ],
      },
      advanceGameTime(state.time, 5),
      { ...inputs, performedActivity: () => "eat" },
    );
    expect(next.agents[0]!.needs.hunger).toBeLessThan(agent.needs.hunger);
  });
});
