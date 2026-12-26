import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import {
  createOjaObaPopulationPortal,
  ojaObaPopulationNavigation,
} from "@/game/npc-population-oja-oba";
import { applyPopulationPortalCommand } from "@/game/npc-population-transition";
import { populationNeighborhoodOwnsActor } from "@/game/npc-population-neighborhood";

describe("Oja-Oba transition dispatch", () => {
  it("rejects unlocated agents and transfers only the confirmed identity", () => {
    const portal = createOjaObaPopulationPortal()!;
    expect(portal).not.toBeNull();
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = state.agents.find(
      (item) => item.identity.homeDistrictId === portal.interior.districtId,
    )!;
    const command = {
      kind: "enter" as const,
      npcId: agent.identity.id,
      portal,
      entryReady: true,
      canWalk: ojaObaPopulationNavigation.canWalk,
      environment: {
        weather: "sunny" as const,
        events: [],
        closedLocationSlugs: new Set<string>(),
        unsafeDistrictIds: new Set<string>(),
      },
    };
    expect(applyPopulationPortalCommand(state, command)).toBe(state);
    const ready = {
      ...state,
      agents: state.agents.map((item) =>
        item === agent
          ? {
              ...item,
              destination: portal.interior,
              location: { endpoint: portal.exterior, journey: null },
            }
          : item,
      ),
    };
    const entered = applyPopulationPortalCommand(ready, command);
    expect(
      populationNeighborhoodOwnsActor(entered, agent.identity.id, portal.interior.districtId),
    ).toBe(false);
    expect(applyPopulationPortalCommand(entered, command)).toBe(entered);
    const returned = applyPopulationPortalCommand(entered, {
      kind: "exit",
      npcId: agent.identity.id,
      portal,
      position: portal.exit,
    });
    expect(
      populationNeighborhoodOwnsActor(returned, agent.identity.id, portal.interior.districtId),
    ).toBe(true);
  });
});
