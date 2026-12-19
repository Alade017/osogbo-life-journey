import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME, advanceGameTime } from "@/lib/game-time";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import {
  runtimeSocialAction,
  runtimeCompleteNpcWork,
  runtimeNpcPurchase,
} from "@/game/npc-population-commands";
import type { PopulationVenueExecution } from "@/game/npc-population-scene";

const scene = {
  kind: "venue",
  districtId: "oja-oba",
  locationSlug: "oja-oba",
  landmarkId: "oja-oba-market",
} as const;
const base = createPopulationRuntime("player", INITIAL_GAME_TIME);
const worker = base.agents.find((a) => a.identity.category === "worker")!;
const npcId = worker.identity.id;
const decision = {
  activity: "work",
  place: "workplace",
  reason: "schedule",
  startedAt: 420,
} as const;
const agent = {
  ...worker,
  identity: { ...worker.identity, employment: { jobId: "job-1", jobSlug: "market-sales-assistant", jobTitle: "Market Sales Assistant", salary: 3500, locationId: "location-1", locationSlug: "oja-oba", placeSlug: "market-stall", districtId: "oja-oba", landmarkId: "oja-oba-market", shiftStartHour: 7, shiftEndHour: 8, durationMinutes: 60 } },
  location: { endpoint: { destination: scene, accessCell: [0, 0] as const }, journey: null },
  destination: scene,
  effectiveDecision: decision,
  lastVenueCompletion: {
    id: JSON.stringify([npcId, scene.landmarkId, "stall", "work", 420]),
    scene,
    fixtureId: "stall",
    activity: "work",
    verifiedMinutes: 60,
    completedMinute: 480,
  },
};
const state = { ...base, agents: [agent] };
const context = { scene, distance: 1, maxDistance: 2, available: true, moving: false };
const execution: PopulationVenueExecution = {
  scene,
  activity: "work",
  startedAt: 420,
  assignment: {
    npcId,
    fixtureId: "stall",
    task: { label: "Work", motion: "Work", fixtureKinds: ["counter"] },
    route: [[0, 0]],
    target: [0, 0],
  },
};
describe("population commands", () => {
  it("updates only the targeted relationship and rejects distant or repeated interactions", () => {
    const first = runtimeSocialAction(state, npcId, "greet", context);
    expect(first.accepted).toBe(true);
    expect(first.state.agents[0]!.relationship.friendship).toBe(2);
    expect(runtimeSocialAction(first.state, npcId, "greet", context).state).toBe(first.state);
    expect(runtimeSocialAction(state, npcId, "greet", { ...context, distance: 3 }).state).toBe(
      state,
    );
  });
  it("requires observer-confirmed completion and credits a work event once", () => {
    const evidence = { completed: true, completedMinute: 480, requiredMinutes: 60, pay: 3500 };
    const withoutObserver = { ...state, agents: [{ ...agent, lastVenueCompletion: undefined }] };
    expect(runtimeCompleteNpcWork(withoutObserver, npcId, execution, evidence).accepted).toBe(false);
    expect(
      runtimeCompleteNpcWork(state, npcId, execution, { ...evidence, completed: false }).state,
    ).toBe(state);
    const paid = runtimeCompleteNpcWork(state, npcId, execution, evidence);
    expect(paid.accepted).toBe(true);
    expect(paid.state.agents[0]!.budget.cash).toBe(worker.budget.cash + 3500);
    expect(runtimeCompleteNpcWork(state, npcId, execution, { ...evidence, pay: 3501 }).accepted).toBe(false);
    expect(
      runtimeCompleteNpcWork(
        { ...paid.state, time: advanceGameTime(state.time, 5) },
        npcId,
        execution,
        { ...evidence, completedMinute: 485 },
      ).accepted,
    ).toBe(false);

    // Runtime-only receipt arrays reset on recreation; the persisted budget high-water
    // mark must still reject a replay of the same completed shift.
    const restoredAgent = {
      ...agent,
      budget: paid.state.agents[0]!.budget,
      completedEconomyIds: [],
    };
    const restored = { ...state, agents: [restoredAgent] };
    expect(runtimeCompleteNpcWork(restored, npcId, execution, evidence).accepted).toBe(false);
  });
  it("requires a shopping intention and rejects repeated purchases", () => {
    const offers = [{ id: "food", category: "food", price: 100, available: true }] as const;
    expect(runtimeNpcPurchase(state, npcId, scene, offers, "food", "purchase-1").accepted).toBe(
      false,
    );
    const shopping = {
      ...state,
      agents: [
        {
          ...agent,
          effectiveDecision: { ...decision, activity: "shop" as const, place: "market" as const },
        },
      ],
    };
    const bought = runtimeNpcPurchase(shopping, npcId, scene, offers, "food", "purchase-1");
    expect(bought.accepted).toBe(true);
    expect(
      runtimeNpcPurchase(bought.state, npcId, scene, offers, "food", "purchase-1").accepted,
    ).toBe(false);
  });
});
