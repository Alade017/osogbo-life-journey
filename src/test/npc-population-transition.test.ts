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

  it("routes venue exits to the assigned residential neighbourhood slug", () => {
    const portal = createOjaObaPopulationPortal()!;
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = state.agents.find(
      (item) => item.identity.homeDistrictId === portal.interior.districtId,
    )!;
    const residentialSceneSlug = "oja-oba-residential";
    const inside = {
      ...state,
      agents: state.agents.map((item) =>
        item === agent
          ? {
              ...item,
              residentialHome: {
                npcId: item.identity.id,
                compoundId: "oja-oba:oja-oba-residential:compound-01",
                sceneSlug: residentialSceneSlug,
                districtId: item.identity.homeDistrictId,
                approach: { x: 12, y: 20 },
                entrance: { x: 12, y: 18 },
                entranceIndex: 0 as const,
              },
              destination: portal.interior,
              location: {
                endpoint: { destination: portal.interior, accessCell: portal.exterior.accessCell },
                journey: null,
              },
            }
          : item,
      ),
    };
    const returned = applyPopulationPortalCommand(inside, {
      kind: "exit",
      npcId: agent.identity.id,
      portal,
      position: portal.exit,
    });
    expect(
      returned.agents.find((item) => item.identity.id === agent.identity.id)?.neighborhoodReturn,
    ).toEqual({ sceneSlug: residentialSceneSlug, status: "walking" });
  });

  it("routes an owned-home exit to its mapped scene before the compound assignment is materialized", () => {
    const portal = createOjaObaPopulationPortal()!;
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = state.agents.find(
      (item) => item.identity.homeDistrictId === portal.interior.districtId,
    )!;
    const mappedSceneSlug = "mapped-residential-scene";
    const inside = {
      ...state,
      agents: state.agents.map((item) =>
        item === agent
          ? {
              ...item,
              ownedHome: {
                propertyId: "owned-property",
                houseTypeId: "bungalow",
                districtId: item.identity.homeDistrictId!,
                purchasePrice: 250_000,
                purchasedAtMinute: 10,
                residenceMapping: {
                  compoundId: `${item.identity.homeDistrictId}: ${mappedSceneSlug}:lot-1`.replace(": ", ":"),
                  obstacleId: "lot-1",
                  sceneSlug: mappedSceneSlug,
                  districtId: item.identity.homeDistrictId!,
                },
              },
              destination: portal.interior,
              location: {
                endpoint: { destination: portal.interior, accessCell: portal.exterior.accessCell },
                journey: null,
              },
            }
          : item,
      ),
    };
    const returned = applyPopulationPortalCommand(inside, {
      kind: "exit",
      npcId: agent.identity.id,
      portal,
      position: portal.exit,
    });
    expect(
      returned.agents.find((item) => item.identity.id === agent.identity.id)?.neighborhoodReturn,
    ).toEqual({ sceneSlug: mappedSceneSlug, status: "walking" });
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
