import { describe, expect, it } from "vitest";
import { createPopulationRuntime, type PopulationRuntime } from "@/game/npc-population-runtime";
import {
  observeResidentialMeal,
  type ResidentialMealAssignment,
  type ResidentialMealObservation,
} from "@/game/npc-population-meal-observer";
import { advanceGameTime, INITIAL_GAME_TIME } from "@/lib/game-time";
import type { PopulationFoodStock } from "@/game/npc-population-food-catalogue";

const meal: readonly PopulationFoodStock[] = [{
  itemId: "prepared-meal",
  name: "Prepared meal",
  quantity: 1,
  preparation: "consumable",
  mealEffect: { hungerRestore: 30, durationMinutes: 3 },
}];

describe("residential NPC meal observer", () => {
  it("consumes one prepared meal only after continuous eating at an authored seat", () => {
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
      id: "authored-seat",
      residenceId: "owned-residence",
      scene,
      kind: "seat" as const,
      access: "shared" as const,
      authorizedNpcIds: [original.identity.id],
      approach: [1, 2] as const,
      anchor: [1, 0.06, 2] as const,
      facing: 0,
    };
    const agent = {
      ...original,
      destination: scene,
      location: {
        endpoint: { destination: scene, accessCell: [0, 0] as const },
        journey: null,
      },
      effectiveDecision: {
        activity: "eat",
        place: "home",
        reason: "hunger",
        startedAt: now,
      } as const,
      foodInventory: meal,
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
    let state: PopulationRuntime = {
      ...base,
      agents: base.agents.map((item) => item.identity.id === agent.identity.id ? agent : item),
    };
    const assignment: ResidentialMealAssignment = {
      npcId: agent.identity.id,
      station,
      itemId: "prepared-meal",
      decisionMinute: now,
    };
    const session = `${station.residenceId}:${agent.identity.id}:${now}:${station.id}:prepared-meal`;
    const observe = (minute: number, pose: ResidentialMealObservation["pose"] = "eat") =>
      observeResidentialMeal(state, assignment, {
        session,
        minute,
        station,
        anchor: station.anchor,
        facing: station.facing,
        pose,
        stationAvailable: true,
        reservedForNpcId: agent.identity.id,
        active: true,
      });

    const invalid = observe(now, "idle");
    expect(invalid.agents.find((item) => item.identity.id === agent.identity.id)?.foodInventory).toEqual(meal);

    state = observe(now);
    expect(state.agents.find((item) => item.identity.id === agent.identity.id)?.residentialMealProgress?.verifiedMinutes).toBe(0);
    for (let elapsed = 1; elapsed <= 3; elapsed += 1) {
      state = { ...state, time: advanceGameTime(state.time, 1) };
      state = observe(now + elapsed);
    }

    const completed = state.agents.find((item) => item.identity.id === agent.identity.id)!;
    expect(completed.foodInventory).toEqual([]);
    expect(completed.needs.hunger).toBe(Math.min(100, agent.needs.hunger + 30));
    expect(completed.residentialMealProgress).toBeUndefined();
    expect(completed.completedMealIds).toContain(JSON.stringify([agent.identity.id, "meal", now]));
  });
});
