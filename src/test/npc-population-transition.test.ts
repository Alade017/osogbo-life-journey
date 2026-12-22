import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { createOjaObaPopulationPortal } from "@/game/npc-population-oja-oba";
import { applyPopulationPortalCommand } from "@/game/npc-population-transition";
import { populationNeighborhoodOwnsActor } from "@/game/npc-population-neighborhood";

describe("venue portal transition dispatch", () => {
  it("rejects an unverified Oja-Oba entrance and transfers only after verified exterior arrival", () => {
    const authoredPortal = createOjaObaPopulationPortal()!;
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = state.agents.find(
      (item) => item.identity.source === "generated" &&
        item.identity.homeDistrictId === authoredPortal.interior.districtId,
    )!;
    const approachCell = authoredPortal.exterior.accessCell;
    const exteriorRoadCell = [approachCell[0] - 1, approachCell[1]] as const;
    const portal = {
      ...authoredPortal,
      exteriorApproach: {
        approachPoint: { x: 400, y: 300 },
        approachCell,
        exteriorRoadCell,
        pedestrianRoute: [exteriorRoadCell, approachCell],
      },
    };
    const command = {
      kind: "enter" as const,
      npcId: agent.identity.id,
      portal,
      entryReady: true,
      canWalk: () => true,
      environment: {
        weather: "sunny" as const,
        events: [],
        closedLocationSlugs: new Set<string>(),
        unsafeDistrictIds: new Set<string>(),
      },
    };
    const unverifiedCommand = { ...command, portal: authoredPortal };
    expect(applyPopulationPortalCommand(state, unverifiedCommand)).toBe(state);

    const ready = {
      ...state,
      agents: state.agents.map((item) =>
        item === agent
          ? {
              ...item,
              destination: portal.interior,
              effectiveDecision: {
                activity: "shop" as const,
                place: "market" as const,
                reason: "schedule" as const,
                startedAt: 0,
              },
              location: { endpoint: portal.exterior, journey: null },
              venueApproach: {
                sceneSlug: portal.interior.locationSlug!,
                landmarkId: portal.interior.landmarkId!,
                decisionMinute: 0,
                status: "arrived" as const,
                position: { x: 400, y: 300 },
              },
            }
          : item,
      ),
    };
    expect(applyPopulationPortalCommand(ready, unverifiedCommand)).toBe(ready);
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
