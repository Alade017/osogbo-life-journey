import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { buildNpcPopulation } from "@/game/npc-population";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import {
  applyNpcResidentialVisitCommand,
  type NpcResidentialVisitCommand,
} from "@/game/npc-population-residential-visit";
import type { NpcResidentialPortal } from "@/game/npc-population-residential-interior";

const gameMinute = (time: typeof INITIAL_GAME_TIME) =>
  (time.day - 1) * 1440 + time.hour * 60 + time.minute;

function fixture() {
  const initial = createPopulationRuntime("player", INITIAL_GAME_TIME, buildNpcPopulation(500));
  const agent = initial.agents.find((item) => item.identity.source === "generated")!;
  const districtId = agent.identity.homeDistrictId!;
  const scene = {
    kind: "district" as const,
    districtId,
    locationSlug: null,
    landmarkId: null,
  };
  const minute = gameMinute(initial.time);
  const resident = {
    ...agent,
    location: { endpoint: { destination: scene, accessCell: [0, 0] as const }, journey: null },
    destination: scene,
    decision: { activity: "sleep" as const, place: "home" as const, reason: "schedule" as const, startedAt: minute },
    effectiveDecision: { activity: "sleep" as const, place: "home" as const, reason: "schedule" as const, startedAt: minute },
    reaction: "routine" as const,
  };
  const state = {
    ...initial,
    agents: initial.agents.map((item) => item.identity.id === agent.identity.id ? resident : item),
  };
  const portal: NpcResidentialPortal = {
    residenceId: "residence-1",
    householdId: "household-1",
    lotId: "neighborhood-residence:home-scene:compound-1",
    districtId,
    sceneSlug: "home-scene",
    obstacleId: "compound-1",
    houseTypeId: "single-room",
    gate: { x: 10, y: 10 },
    courtyardApproach: { x: 10, y: 9 },
    exteriorDoorway: { x: 10, y: 8, width: 1 },
    interiorThreshold: [0, 0.06, 1],
    roomTransform: { position: [0, 0, 0], rotationY: Math.PI },
    floor: 0,
    sanitationStations: [],
    diningStations: [],
    cookingStations: [],
    restStation: {
      id: "residence-1:bed-1",
      residenceId: "residence-1",
      scene,
      kind: "bed",
      access: "private",
      authorizedNpcIds: [agent.identity.id],
      approach: [0, 1],
      anchor: [0, 0.06, 1],
      facing: 0,
    },
  };
  return { state, portal, npcId: agent.identity.id, minute };
}

describe("NPC residential visit transitions", () => {
  it("requires observed entry and exit boundaries and clears ownership only after exterior confirmation", () => {
    const { state, portal, npcId, minute } = fixture();
    const begin: NpcResidentialVisitCommand = {
      kind: "begin-entry", npcId, portal, minute, atCourtyardApproach: true,
    };
    const entering = applyNpcResidentialVisitCommand(state, begin);
    expect(entering.agents.find((agent) => agent.identity.id === npcId)?.residentialVisit)
      .toMatchObject({ phase: "entering", residenceId: portal.residenceId, floor: 0 });

    const notReady = applyNpcResidentialVisitCommand(entering, {
      kind: "confirm-entry", npcId, portal, minute, mountedResidenceId: "another-residence",
    });
    expect(notReady).toBe(entering);

    const inside = applyNpcResidentialVisitCommand(entering, {
      kind: "confirm-entry", npcId, portal, minute, mountedResidenceId: portal.residenceId,
    });
    expect(inside.agents.find((agent) => agent.identity.id === npcId)?.residentialVisit)
      .toMatchObject({ phase: "inside", enteredMinute: minute });

    const notAtDoor = applyNpcResidentialVisitCommand(inside, {
      kind: "begin-exit", npcId, portal, minute, atInteriorThreshold: false,
    });
    expect(notAtDoor).toBe(inside);

    const exiting = applyNpcResidentialVisitCommand(inside, {
      kind: "begin-exit", npcId, portal, minute, atInteriorThreshold: true,
    });
    expect(exiting.agents.find((agent) => agent.identity.id === npcId)?.residentialVisit?.phase)
      .toBe("exiting");

    const stillInside = applyNpcResidentialVisitCommand(exiting, {
      kind: "confirm-exit", npcId, portal, minute, outsideGate: false,
    });
    expect(stillInside).toBe(exiting);

    const outside = applyNpcResidentialVisitCommand(exiting, {
      kind: "confirm-exit", npcId, portal, minute, outsideGate: true,
    });
    expect(outside.agents.find((agent) => agent.identity.id === npcId)?.residentialVisit)
      .toBeUndefined();
  });

  it("rejects entry without home intent, a confirmed district location, or matching household authorization", () => {
    const { state, portal, npcId, minute } = fixture();
    const agent = state.agents.find((item) => item.identity.id === npcId)!;
    const noHomeIntent = {
      ...state,
      agents: state.agents.map((item) => item.identity.id === npcId
        ? { ...item, effectiveDecision: { ...agent.effectiveDecision!, place: "work" as const } }
        : item),
    };
    expect(applyNpcResidentialVisitCommand(noHomeIntent, {
      kind: "begin-entry", npcId, portal, minute, atCourtyardApproach: true,
    })).toBe(noHomeIntent);

    expect(applyNpcResidentialVisitCommand(state, {
      kind: "begin-entry", npcId,
      portal: { ...portal, restStation: { ...portal.restStation, authorizedNpcIds: ["another-npc"] } },
      minute, atCourtyardApproach: true,
    })).toBe(state);

    expect(applyNpcResidentialVisitCommand(state, {
      kind: "begin-entry", npcId, portal, minute: minute + 1, atCourtyardApproach: true,
    })).toBe(state);
  });

  it("does not accept a stale or mismatched portal for a visit already in progress", () => {
    const { state, portal, npcId, minute } = fixture();
    const entering = applyNpcResidentialVisitCommand(state, {
      kind: "begin-entry", npcId, portal, minute, atCourtyardApproach: true,
    });
    const wrongPortal = { ...portal, lotId: "another-lot" };
    expect(applyNpcResidentialVisitCommand(entering, {
      kind: "confirm-entry", npcId, portal: wrongPortal, minute, mountedResidenceId: portal.residenceId,
    })).toBe(entering);
    expect(applyNpcResidentialVisitCommand(entering, {
      kind: "confirm-entry", npcId, portal, minute: minute - 1, mountedResidenceId: portal.residenceId,
    })).toBe(entering);
  });

  it("can cancel before crossing the doorway and can finish entry after an intent interruption", () => {
    const { state, portal, npcId, minute } = fixture();
    const entering = applyNpcResidentialVisitCommand(state, {
      kind: "begin-entry", npcId, portal, minute, atCourtyardApproach: true,
    });
    const cancelled = applyNpcResidentialVisitCommand(entering, {
      kind: "cancel-entry", npcId, portal, minute, atCourtyardApproach: true,
    });
    expect(cancelled.agents.find((agent) => agent.identity.id === npcId)?.residentialVisit)
      .toBeUndefined();

    const enteringAgain = applyNpcResidentialVisitCommand(state, {
      kind: "begin-entry", npcId, portal, minute, atCourtyardApproach: true,
    });
    const interrupted = {
      ...enteringAgain,
      agents: enteringAgain.agents.map((agent) => agent.identity.id === npcId
        ? {
            ...agent,
            effectiveDecision: {
              activity: "work" as const,
              place: "work" as const,
              reason: "schedule" as const,
              startedAt: minute + 1,
            },
          }
        : agent),
    };
    const inside = applyNpcResidentialVisitCommand(interrupted, {
      kind: "confirm-entry", npcId, portal, minute, mountedResidenceId: portal.residenceId,
    });
    expect(inside.agents.find((agent) => agent.identity.id === npcId)?.residentialVisit?.phase)
      .toBe("inside");
    const exiting = applyNpcResidentialVisitCommand(inside, {
      kind: "begin-exit", npcId, portal, minute, atInteriorThreshold: true,
    });
    const outside = applyNpcResidentialVisitCommand(exiting, {
      kind: "confirm-exit", npcId, portal, minute, outsideGate: true,
    });
    expect(outside.agents.find((agent) => agent.identity.id === npcId)?.residentialVisit)
      .toBeUndefined();
  });
});
