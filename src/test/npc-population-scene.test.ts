import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME, advanceGameTime } from "@/lib/game-time";
import { createPopulationRuntime, advancePopulationRuntime } from "@/game/npc-population-runtime";
import {
  populationSceneAgents,
  planPopulationVenueExecution,
  confirmPopulationVenueArrival,
} from "@/game/npc-population-scene";
import type { PopulationDestination } from "@/game/npc-population-movement";

const time = INITIAL_GAME_TIME;
const runtime = createPopulationRuntime("player", time);
const worker = runtime.agents.find((a) => a.identity.category === "worker")!;
const scene: PopulationDestination = {
  kind: "venue",
  districtId: "oja-oba",
  locationSlug: "oja-oba",
  landmarkId: "oja-oba-market",
};
const decision = {
  activity: "work",
  place: "workplace",
  reason: "schedule",
  startedAt: 0,
} as const;
const agent = {
  ...worker,
  destination: scene,
  effectiveDecision: decision,
  location: { endpoint: { destination: scene, accessCell: [0, 0] as const }, journey: null },
};
describe("population scene ownership and occupation", () => {
  it("does not expose unlocated or merely intended actors", () => {
    expect(populationSceneAgents(runtime, scene)).toEqual([]);
    expect(populationSceneAgents({ ...runtime, agents: [agent] }, scene)).toEqual([agent]);
  });
  it("requires confirmed station arrival and invalidates stale assignments", () => {
    const execution = planPopulationVenueExecution({
      agent,
      scene,
      sceneKind: "market",
      fixtures: [{ id: "stall", label: "Stall", detail: "", kind: "counter", position: [1, 1] }],
      position: [0, 0],
      reservedFixtureIds: new Set(),
      occupiedTargets: [],
      approach: () => [
        [0, 0],
        [1, 0],
      ],
    });
    expect(execution).not.toBeNull();
    expect(
      confirmPopulationVenueArrival(execution!, agent, [0, 0], time, true)?.startedAt,
    ).toBeNull();
    expect(
      confirmPopulationVenueArrival(execution!, agent, [1, 0], time, true)?.startedAt,
    ).not.toBeNull();
    expect(confirmPopulationVenueArrival(execution!, agent, [1, 0], time, false)).toBeNull();
    expect(
      confirmPopulationVenueArrival(
        execution!,
        { ...agent, destination: null },
        [1, 0],
        time,
        true,
      ),
    ).toBeNull();
  });
  it("rejects venue task definitions when the scene has no mounted execution adapter", () => {
    expect(planPopulationVenueExecution({
      agent,
      scene,
      sceneKind: "bank",
      fixtures: [{ id: "counter", label: "Counter", detail: "", kind: "counter", position: [1, 1] }],
      position: [0, 0],
      reservedFixtureIds: new Set(),
      occupiedTargets: [],
      approach: () => [[0, 0], [1, 0]],
    })).toBeNull();
  });
    it("does not grant recovery to an unlocated agent even with an activity callback", () => {
    const next = advancePopulationRuntime(runtime, advanceGameTime(time, 5), {
      isActive: () => true,
      environmentAt: () => ({
        weather: "sunny",
        events: [],
        closedLocationSlugs: new Set(),
        unsafeDistrictIds: new Set(),
      }),
      performedActivity: () => "eat",
    });
    expect(next.agents[0]!.needs.hunger).toBeLessThan(runtime.agents[0]!.needs.hunger);
  });
});
