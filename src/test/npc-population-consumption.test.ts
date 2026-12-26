import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { populationMealEffect } from "@/game/npc-population-meal-effects";
import { runtimeConsumeNpcMeal, type PopulationMealCompletion } from "@/game/npc-population-consumption";

const base = createPopulationRuntime("player", INITIAL_GAME_TIME);
const npc = base.agents[0]!;
const scene = { kind: "venue", districtId: "riverside", locationSlug: "food-court", landmarkId: "food-court" } as const;
const now = (base.time.day - 1) * 1440 + base.time.hour * 60 + base.time.minute;
const item = { itemId: "meal", name: "Test meal", quantity: 2, preparation: "consumable" as const,
  mealEffect: { hungerRestore: 35, durationMinutes: 3 } };
const agent = { ...npc, destination: scene, needs: { ...npc.needs, hunger: 80 },
  location: { endpoint: { destination: scene, accessCell: [0, 0] as const }, journey: null },
  effectiveDecision: { activity: "eat", place: "home", reason: "schedule", startedAt: now - 5 } as const,
  foodInventory: [item] };
const state = { ...base, agents: [agent] };
const evidence: PopulationMealCompletion = { scene, itemId: "meal", decisionMinute: now - 5,
  startedMinute: now - 3, completedMinute: now, verifiedMinutes: 3, completed: true, stationAvailable: true };

describe("NPC meal effect and atomic consumption", () => {
  it("inverts signed player hunger effects and preserves catalogue duration", () => {
    expect(populationMealEffect({ stat_changes: { hunger: -35 }, time_minutes: 3 }))
      .toEqual({ hungerRestore: 35, durationMinutes: 3 });
    for (const value of [{}, { stat_changes: { thirst: -35 }, time_minutes: 1 },
      { stat_changes: { hunger: 35 }, time_minutes: 3 },
      { stat_changes: { hunger: -101 }, time_minutes: 3 },
      { stat_changes: { hunger: -35 }, time_minutes: 0 },
      { stat_changes: { hunger: -35, unknown: 1 }, time_minutes: 3 }])
      expect(populationMealEffect(value)).toBeNull();
  });
  it("deducts one unit, clamps hunger and leaves other needs and money unchanged", () => {
    const result = runtimeConsumeNpcMeal(state, npc.identity.id, evidence);
    expect(result.accepted).toBe(true);
    const updated = result.state.agents[0]!;
    expect(updated.foodInventory?.[0]?.quantity).toBe(1);
    expect(updated.needs).toEqual({ ...agent.needs, hunger: 100 });
    expect(updated.budget).toBe(agent.budget);
    expect(state.agents[0]?.foodInventory[0]?.quantity).toBe(2);
    expect(runtimeConsumeNpcMeal(result.state, npc.identity.id, evidence).state).toBe(result.state);
  });
  it("rejects stale, interrupted, incomplete and wrong-scene evidence without mutation", () => {
    for (const patch of [{ completed: false }, { stationAvailable: false }, { verifiedMinutes: 2 },
      { completedMinute: now - 1 }, { itemId: "missing" },
      { scene: { ...scene, locationSlug: "other" } }])
      expect(runtimeConsumeNpcMeal(state, npc.identity.id, { ...evidence, ...patch }).state).toBe(state);
  });
  it("rejects ingredients and removes the last unit of a valid meal", () => {
    const raw = { ...state, agents: [{ ...agent, foodInventory: [{ ...item, preparation: "ingredient" as const }] }] };
    expect(runtimeConsumeNpcMeal(raw, npc.identity.id, evidence).state).toBe(raw);
    const last = { ...state, agents: [{ ...agent, foodInventory: [{ ...item, quantity: 1 }] }] };
    expect(runtimeConsumeNpcMeal(last, npc.identity.id, evidence).state.agents[0]?.foodInventory).toEqual([]);
  });
});
