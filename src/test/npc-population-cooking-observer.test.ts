import { describe, expect, it } from "vitest";
import { createPopulationRuntime, type PopulationRuntime } from "@/game/npc-population-runtime";
import {
  observeResidentialCooking,
  type ResidentialCookingAssignment,
  type ResidentialCookingObservation,
} from "@/game/npc-population-cooking-observer";
import { POPULATION_COOK_DURATION, type PopulationRecipe } from "@/game/npc-population-cooking";
import { advanceGameTime, INITIAL_GAME_TIME } from "@/lib/game-time";
import type { PopulationFoodStock } from "@/game/npc-population-food-catalogue";

const recipe: PopulationRecipe = {
  mealId: "jollof",
  ingredients: [{ itemIds: ["raw-item"], quantity: 2 }],
  outputQuantity: 1,
  output: {
    id: "meal-item",
    slug: "meal-item",
    name: "Prepared meal",
    category: "food",
    icon: "",
    usable: true,
    effects: { stat_changes: { hunger: -35 }, time_minutes: 5 },
    buy_price: 1,
    max_stack: 5,
    stackable: true,
  },
};
const stock: readonly PopulationFoodStock[] = [{
  itemId: "raw-item",
  name: "Raw ingredient",
  quantity: 3,
  preparation: "ingredient",
}];

describe("residential NPC cooking observer", () => {
  it("only creates a meal after consecutive stove observations and does not recover hunger", () => {
    const base = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const original = base.agents[0]!;
    const scene = {
      kind: "district" as const,
      districtId: original.identity.homeDistrictId ?? "test",
      locationSlug: null,
      landmarkId: null,
    };
    const now = (base.time.day - 1) * 1440 + base.time.hour * 60 + base.time.minute;
    const station = {
      id: "authored-stove",
      residenceId: "owned-residence",
      scene,
      authorizedNpcIds: [original.identity.id],
      approach: [1, 2] as const,
      anchor: [1, 0.06, 2] as const,
      facing: 0,
      furnitureType: "stove" as const,
    };
    const agent = {
      ...original,
      destination: scene,
      location: {
        endpoint: { destination: scene, accessCell: [0, 0] as const },
        journey: null,
      },
      effectiveDecision: {
        activity: "prepare",
        place: "home",
        reason: "schedule",
        startedAt: now,
      } as const,
      foodInventory: stock,
      residentialVisit: {
        residenceId: station.residenceId,
        householdId: "household",
        lotId: "lot",
        districtId: scene.districtId,
        sceneSlug: "authored-scene",
        obstacleId: "compound",
        houseTypeId: "bungalow",
        floor: 0 as const,
        phase: "inside" as const,
        decisionMinute: now,
        enteredMinute: now,
        lastTransitionMinute: now,
      },
    };
    let state: PopulationRuntime = { ...base, agents: base.agents.map((item) => item.identity.id === agent.identity.id ? agent : item) };
    const assignment: ResidentialCookingAssignment = {
      npcId: agent.identity.id,
      station,
      recipe,
      decisionMinute: now,
    };
    const session = `${station.residenceId}:${agent.identity.id}:${now}:${station.id}:${recipe.mealId}`;
    const observe = (minute: number, overrides: Partial<ResidentialCookingObservation> = {}) =>
      observeResidentialCooking(state, assignment, {
        session,
        minute,
        station,
        anchor: station.anchor,
        facing: station.facing,
        pose: "cook",
        stationAvailable: true,
        reservedForNpcId: agent.identity.id,
        active: true,
        ...overrides,
      });

    state = observe(now, { stationAvailable: false });
    expect(state.agents.find((item) => item.identity.id === agent.identity.id)?.foodInventory).toEqual(stock);

    state = observe(now);
    expect(state.agents.find((item) => item.identity.id === agent.identity.id)?.residentialCookingProgress?.verifiedMinutes).toBe(0);
    for (let elapsed = 1; elapsed <= POPULATION_COOK_DURATION; elapsed += 1) {
      state = { ...state, time: advanceGameTime(state.time, 1) };
      const minute = now + elapsed;
      state = observe(minute);
    }

    const completed = state.agents.find((item) => item.identity.id === agent.identity.id)!;
    expect(completed.foodInventory).toContainEqual(expect.objectContaining({
      itemId: "meal-item",
      quantity: 1,
      preparation: "consumable",
    }));
    expect(completed.needs).toBe(agent.needs);
    expect(completed.residentialCookingProgress).toBeUndefined();
    expect(completed.completedCookingIds).toContain(JSON.stringify([agent.identity.id, "cook", now]));
  });

  it("does not credit an actor that is not in the cooking pose", () => {
    const base = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = base.agents[0]!;
    const scene = {
      kind: "district" as const,
      districtId: agent.identity.homeDistrictId ?? "test",
      locationSlug: null,
      landmarkId: null,
    };
    const now = 480;
    const station = {
      id: "stove",
      residenceId: "residence",
      scene,
      authorizedNpcIds: [agent.identity.id],
      approach: [1, 2] as const,
      anchor: [1, 0.06, 2] as const,
      facing: 0,
      furnitureType: "stove" as const,
    };
    const activeAgent = {
      ...agent,
      destination: scene,
      location: { endpoint: { destination: scene, accessCell: [0, 0] as const }, journey: null },
      effectiveDecision: { activity: "prepare", place: "home", reason: "schedule", startedAt: now } as const,
      foodInventory: stock,
      residentialVisit: {
        residenceId: "residence", householdId: "household", lotId: "lot",
        districtId: scene.districtId, sceneSlug: "scene", obstacleId: "compound",
        houseTypeId: "bungalow", floor: 0 as const, phase: "inside" as const,
        decisionMinute: now, enteredMinute: now, lastTransitionMinute: now,
      },
    };
    const state = { ...base, agents: base.agents.map((item) => item.identity.id === agent.identity.id ? activeAgent : item) };
    const result = observeResidentialCooking(state, {
      npcId: agent.identity.id, station, recipe, decisionMinute: now,
    }, {
      session: `${station.residenceId}:${agent.identity.id}:${now}:${station.id}:${recipe.mealId}`, minute: now, station, anchor: station.anchor, facing: 0,
      pose: "idle", stationAvailable: true, reservedForNpcId: agent.identity.id, active: true,
    });
    expect(result.agents.find((item) => item.identity.id === agent.identity.id)?.residentialCookingProgress).toBeUndefined();
  });
});
