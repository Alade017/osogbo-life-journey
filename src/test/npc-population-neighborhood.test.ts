import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { populationNeighborhoodPresence } from "@/game/npc-population-neighborhood";
describe("neighborhood population planning", () => {
  it("preserves fallback crowd behavior and gates registered wandering by local street intent", () => {
    const runtime = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = runtime.agents[0]!;
    const district = agent.identity.homeDistrictId!;
    const location = {
      endpoint: {
        destination: {
          kind: "district",
          districtId: district,
          locationSlug: null,
          landmarkId: null,
        },
        accessCell: [0, 0] as const,
      },
      journey: null,
    } as const;
    const street = {
      ...agent,
      location,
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
    expect(populationNeighborhoodPresence(state, agent.identity.id, "other")).toBe(false);
    expect(
      populationNeighborhoodPresence(
        { ...state, agents: [{ ...street, reaction: "safety" }] },
        agent.identity.id,
        district,
      ),
    ).toBe(false);
  });
});
