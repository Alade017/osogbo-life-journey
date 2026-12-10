import { describe, expect, it } from "vitest";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { bukaDoors, bukaSpawn } from "@/game/buka-compound";
import {
  BUKA_POPULATION_ZONE,
  confirmBukaPopulationDoorCrossing,
  confirmBukaPopulationPosition,
  finishBukaPopulationVisit,
  startBukaPopulationVisit,
} from "@/game/npc-population-buka";

function eligibleRuntime() {
  const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
  const agent = state.agents.find(
    (item) => item.identity.source === "generated" && item.identity.homeDistrictId === "olaiya",
  );
  if (!agent) throw new Error("Expected a generated Olaiya resident.");
  return {
    state: {
      ...state,
      agents: state.agents.map((item) =>
        item === agent
          ? {
              ...item,
              reaction: "routine" as const,
              effectiveDecision: {
                activity: "eat" as const,
                place: "home" as const,
                reason: "hunger" as const,
                startedAt: 480,
              },
            }
          : item,
      ),
    },
    npcId: agent.identity.id,
  };
}

describe("Buka local-zone ownership", () => {
  it("starts only an eligible generated Olaiya resident in the authored forecourt", () => {
    const { state, npcId } = eligibleRuntime();
    const started = startBukaPopulationVisit(state, npcId);
    const visit = started.agents.find((item) => item.identity.id === npcId)?.bukaVisit;
    expect(visit).toEqual({
      area: "forecourt",
      position: bukaSpawn,
      decisionMinute: 480,
    });
    expect(BUKA_POPULATION_ZONE).toEqual({
      landmarkId: "olaiya-buka",
      sceneId: "olaiya-buka",
      districtId: "olaiya",
    });
    expect(startBukaPopulationVisit(started, npcId)).toBe(started);
  });

  it("rejects residents from another district and actors without an active eat decision", () => {
    const { state, npcId } = eligibleRuntime();
    const otherDistrict = {
      ...state,
      agents: state.agents.map((item) =>
        item.identity.id === npcId
          ? { ...item, identity: { ...item.identity, homeDistrictId: "oke-fia" as const } }
          : item,
      ),
    };
    expect(startBukaPopulationVisit(otherDistrict, npcId)).toBe(otherDistrict);
    const noDecision = {
      ...state,
      agents: state.agents.map((item) =>
        item.identity.id === npcId ? { ...item, effectiveDecision: undefined } : item,
      ),
    };
    expect(startBukaPopulationVisit(noDecision, npcId)).toBe(noDecision);
  });

  it("records only walkable positions in the actor's currently owned area", () => {
    const { state, npcId } = eligibleRuntime();
    const started = startBukaPopulationVisit(state, npcId);
    expect(confirmBukaPopulationPosition(started, npcId, "hall", [-4.5, 4])).toBe(started);
    expect(confirmBukaPopulationPosition(started, npcId, "forecourt", [100, 100])).toBe(started);
    const updated = confirmBukaPopulationPosition(started, npcId, "forecourt", [-4.5, 6]);
    expect(updated.agents.find((item) => item.identity.id === npcId)?.bukaVisit?.position).toEqual([
      -4.5, 6,
    ]);
  });

  it("changes zone ownership only at the matching authored door endpoints", () => {
    const { state, npcId } = eligibleRuntime();
    const started = startBukaPopulationVisit(state, npcId);
    const atDoor = confirmBukaPopulationPosition(started, npcId, "forecourt", bukaDoors.entrance.fromPoint);
    expect(confirmBukaPopulationDoorCrossing(atDoor, npcId, "entrance", [0, 0])).toBe(atDoor);
    const entered = confirmBukaPopulationDoorCrossing(
      atDoor,
      npcId,
      "entrance",
      bukaDoors.entrance.fromPoint,
    );
    expect(entered.agents.find((item) => item.identity.id === npcId)?.bukaVisit).toMatchObject({
      area: "hall",
      position: bukaDoors.entrance.toPoint,
    });
    const returned = confirmBukaPopulationDoorCrossing(
      entered,
      npcId,
      "entrance",
      bukaDoors.entrance.toPoint,
      "reverse",
    );
    expect(returned.agents.find((item) => item.identity.id === npcId)?.bukaVisit?.area).toBe(
      "forecourt",
    );
  });

  it("releases zone ownership only at the authored forecourt spawn", () => {
    const { state, npcId } = eligibleRuntime();
    const started = startBukaPopulationVisit(state, npcId);
    expect(finishBukaPopulationVisit(started, npcId)).toBe(started);
    const atSpawn = confirmBukaPopulationPosition(started, npcId, "forecourt", bukaSpawn);
    const finished = finishBukaPopulationVisit(atSpawn, npcId);
    expect(finished.agents.find((item) => item.identity.id === npcId)?.bukaVisit).toBeUndefined();
  });
});
