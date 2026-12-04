import { describe, expect, it } from "vitest";
import { advanceNpcNeeds, consumeVerifiedNpcWorkEnergy, type NpcNeeds } from "@/game/npc-population-needs";
import { INITIAL_GAME_TIME, advanceGameTime } from "@/lib/game-time";
import { createPopulationRuntime, type PopulationAgent } from "@/game/npc-population-runtime";
import { observePopulationVenueActivity, type PopulationVenueExecution } from "@/game/npc-population-scene";
import { populationActivityAt } from "@/game/npc-population-routine";

const needs: NpcNeeds = {
  health: 95, hunger: 90, energy: 90, hygiene: 90, social: 90, mood: 90, bladder: 90,
};

describe("verified work energy pilot", () => {
  it("reuses the existing work decay and changes only energy", () => {
    const next = consumeVerifiedNpcWorkEnergy(needs, 15);
    expect(next).toEqual({ ...needs, energy: advanceNpcNeeds(needs, "work", 15).energy });
    expect(consumeVerifiedNpcWorkEnergy(needs, 0)).toBe(needs);
  });

  it("preserves the rest reserve without fabricating recovery", () => {
    let next = needs;
    for (let i = 0; i < 200; i++) next = consumeVerifiedNpcWorkEnergy(next, 15);
    expect(next.energy).toBe(65);
    const exhausted = { ...needs, energy: 10 };
    expect(consumeVerifiedNpcWorkEnergy(exhausted, 15)).toBe(exhausted);
  });

  it("charges only consecutive confirmed work minutes, not arrival, gaps, interruptions or repeats", () => {
    const time = { ...INITIAL_GAME_TIME, hour: 10 };
    const state = createPopulationRuntime("player", time);
    const worker = state.agents.find((agent) => populationActivityAt(agent.identity, time)?.activity === "work")!;
    expect(worker).toBeDefined();
    const scene = {
      kind: "venue" as const, districtId: worker.identity.homeDistrictId!,
      locationSlug: "test-venue", landmarkId: "test-station",
    };
    const execution: PopulationVenueExecution = {
      scene, activity: "work", startedAt: time.hour * 60 + time.minute,
      assignment: {
        npcId: worker.identity.id, fixtureId: "test-fixture",
        task: { label: "Test work", motion: "Work", fixtureKinds: ["counter"] },
        route: [[0, 0]], target: [0, 0],
      },
    };
    const agent: PopulationAgent = {
      ...worker, needs, destination: scene,
      location: { endpoint: { destination: scene, accessCell: [0, 0] }, journey: null },
      effectiveDecision: { activity: "work", place: "workplace", reason: "schedule", startedAt: execution.startedAt! },
      venueExecution: execution,
    };
    const observe = (current: typeof state, available = true, session = "scene") =>
      observePopulationVenueActivity(current, execution, {
        session, minute: (current.time.day - 1) * 1440 + current.time.hour * 60 + current.time.minute,
        position: execution.assignment.target, stationAvailable: available,
      });
    const read = (current: typeof state) => current.agents[0]!;
    const first = observe({ ...state, agents: [agent] });
    expect(read(first).needs).toBe(needs);
    const next = observe({ ...first, time: advanceGameTime(time, 1) });
    expect(read(next).needs.energy).toBeCloseTo(advanceNpcNeeds(needs, "work", 1).energy);
    expect(observe(next)).toBe(next);
    const gap = observe({ ...next, time: advanceGameTime(time, 4) });
    expect(read(gap).needs).toBe(read(next).needs);
    const interrupted = observe({ ...next, time: advanceGameTime(time, 2) }, false);
    expect(read(interrupted).needs).toBe(read(next).needs);
    const remounted = observe({ ...next, time: advanceGameTime(time, 2) }, true, "new-scene");
    expect(read(remounted).needs).toBe(read(next).needs);
    expect(read(next).budget).toBe(worker.budget);
    expect(read(next).lastVerifiedWorkEnergyMinute).toBe(601);
  });
});
