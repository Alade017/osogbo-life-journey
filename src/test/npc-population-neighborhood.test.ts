import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import {
  populationNeighborhoodPresence,
  populationNeighborhoodHomeIntent,
} from "@/game/npc-population-neighborhood";
describe("neighborhood population planning", () => {
  it("preserves fallback crowd behavior and gates registered wandering by local street intent", () => {
    const runtime = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = runtime.agents[0]!;
    const district = agent.identity.homeDistrictId!;
    const street = {
      ...agent,
      effectiveDecision: {
        activity: "commute",
        place: "street",
        reason: "schedule",
        startedAt: 0,
      } as const,
    };
    const state = { ...runtime, agents: [street] };
    expect(populationNeighborhoodPresence(null, agent.identity.id, district)).toBe(true);
    expect(populationNeighborhoodPresence(state, "anonymous", district)).toBe(true);
    expect(populationNeighborhoodPresence(state, agent.identity.id, district)).toBe(true);
    expect(
      populationNeighborhoodPresence(
        { ...state, agents: [{ ...street, reaction: "safety" }] },
        agent.identity.id,
        district,
      ),
    ).toBe(false);
  });

  it("routes only residents with a local home decision to their assigned district scene", () => {
    const runtime = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = runtime.agents.find((item) => item.identity.source === "generated" && item.identity.homeDistrictId)!;
    const district = agent.identity.homeDistrictId!;
    const home = {
      ...agent,
      decision: { activity: "sleep", place: "home", reason: "schedule", startedAt: 0 } as const,
    };
    const state = { ...runtime, agents: [home] };
    expect(populationNeighborhoodHomeIntent(state, agent.identity.id, district)).toBe(true);
    expect(populationNeighborhoodHomeIntent(state, agent.identity.id, "another-district")).toBe(false);
    expect(populationNeighborhoodHomeIntent({
      ...state,
      agents: [{ ...home, neighborhoodPosition: { sceneSlug: "another-scene", x: 0, y: 0 } }],
    }, agent.identity.id, district)).toBe(false);
    expect(populationNeighborhoodHomeIntent({
      ...state,
      agents: [{ ...home, reaction: "safety" }],
    }, agent.identity.id, district)).toBe(false);
  });

  it("keeps unlocated residents idle unless their current decision is an outdoor street activity", () => {
    const runtime = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = runtime.agents[0]!;
    const district = agent.identity.homeDistrictId!;
    expect(populationNeighborhoodPresence(runtime, agent.identity.id, district)).toBe(false);
    const street = {
      ...agent,
      decision: {
        activity: "commute",
        place: "street",
        reason: "schedule",
        startedAt: 0,
      } as const,
    };
    expect(
      populationNeighborhoodPresence({ ...runtime, agents: [street] }, agent.identity.id, district),
    ).toBe(true);
  });
});
