import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { createOjaObaPopulationPortal } from "@/game/npc-population-oja-oba";
import { applyPopulationPortalCommand } from "@/game/npc-population-transition";
import { populationNeighborhoodOwnsActor } from "@/game/npc-population-neighborhood";

describe("NPC portal transitions", () => {
  it("rejects direct exterior-to-interior transfer without an arrived journey", () => {
    const portal = createOjaObaPopulationPortal()!;
    expect(portal).not.toBeNull();
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = state.agents.find(
      (item) => item.identity.homeDistrictId === portal.interior.districtId,
    )!;
    const directExterior = {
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
    const result = applyPopulationPortalCommand(directExterior, {
      kind: "enter",
      npcId: agent.identity.id,
      portal,
      entryReady: true,
      canWalk: () => true,
      environment: {
        weather: "sunny",
        events: [],
        closedLocationSlugs: new Set<string>(),
        unsafeDistrictIds: new Set<string>(),
      },
    });
    expect(result).toBe(directExterior);
    expect(
      populationNeighborhoodOwnsActor(result, agent.identity.id, portal.interior.districtId),
    ).toBe(true);
  });

  it("allows exit only from the interior portal exit and restores exterior ownership", () => {
    const portal = createOjaObaPopulationPortal()!;
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = state.agents.find(
      (item) => item.identity.homeDistrictId === portal.interior.districtId,
    )!;
    const inside = {
      ...state,
      agents: state.agents.map((item) =>
        item === agent
          ? {
              ...item,
              destination: portal.interior,
              location: {
                endpoint: { destination: portal.interior, accessCell: portal.exterior.accessCell },
                journey: null,
              },
            }
          : item,
      ),
    };
    const rejected = applyPopulationPortalCommand(inside, {
      kind: "exit",
      npcId: agent.identity.id,
      portal,
      position: [portal.exit[0] + 2, portal.exit[1]],
    });
    expect(rejected).toBe(inside);
    const returned = applyPopulationPortalCommand(inside, {
      kind: "exit",
      npcId: agent.identity.id,
      portal,
      position: portal.exit,
    });
    expect(
      populationNeighborhoodOwnsActor(returned, agent.identity.id, portal.interior.districtId),
    ).toBe(true);
    expect(
      returned.agents.find((item) => item.identity.id === agent.identity.id)?.location?.endpoint.destination,
    ).toEqual(portal.exterior.destination);
  });
});
