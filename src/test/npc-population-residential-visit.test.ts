import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { applyNpcResidentialVisitCommand, type NpcResidentialPortal } from "@/game/npc-population-residential-visit";

function fixture() {
  const initial = createPopulationRuntime("player", INITIAL_GAME_TIME);
  const agent = initial.agents.find((item) => item.identity.source === "generated")!;
  const districtId = agent.identity.homeDistrictId!;
  const scene = { kind: "district" as const, districtId, locationSlug: null, landmarkId: null };
  const minute = (initial.time.day - 1) * 1440 + initial.time.hour * 60 + initial.time.minute;
  const resident = {
    ...agent,
    residentialHome: { npcId: agent.identity.id, compoundId: "olaiya:home-scene:compound-1", sceneSlug: "home-scene",
      districtId, approach: { x: 10, y: 9 }, entrance: { x: 10, y: 10 }, entranceIndex: 0 },
    location: { endpoint: { destination: scene, accessCell: [0, 0] as const }, journey: null },
    destination: scene,
    decision: { activity: "sleep" as const, place: "home" as const, reason: "schedule" as const, startedAt: minute },
    effectiveDecision: { activity: "sleep" as const, place: "home" as const, reason: "schedule" as const, startedAt: minute },
    reaction: "routine" as const,
  };
  const state = { ...initial, agents: initial.agents.map((item) => item.identity.id === agent.identity.id ? resident : item) };
  const portal: NpcResidentialPortal = {
    residenceId: "residence-1", compoundId: "olaiya:home-scene:compound-1", householdId: "household-1", lotId: "lot-1",
    districtId, sceneSlug: "home-scene", houseTypeId: "single-room", floor: 0,
    gate: { x: 10, y: 10 }, courtyardApproach: { x: 10, y: 9 }, interiorThreshold: [0, 0.06, 1],
    restStation: { id: "residence-1:bed-1", residenceId: "residence-1", authorizedNpcIds: [agent.identity.id] },
  };
  return { state, portal, npcId: agent.identity.id, minute };
}

describe("NPC residential visit transitions", () => {
  it("requires assignment, home intent and observed doorway boundaries", () => {
    const { state, portal, npcId, minute } = fixture();
    const entering = applyNpcResidentialVisitCommand(state, { kind: "begin-entry", npcId, portal, minute, atCourtyardApproach: true });
    expect(entering.agents.find((item) => item.identity.id === npcId)?.residentialVisit).toMatchObject({ phase: "entering" });
    expect(applyNpcResidentialVisitCommand(entering, { kind: "confirm-entry", npcId, portal, minute, mountedResidenceId: "other-home" })).toBe(entering);
    const inside = applyNpcResidentialVisitCommand(entering, { kind: "confirm-entry", npcId, portal, minute, mountedResidenceId: portal.residenceId });
    expect(inside.agents.find((item) => item.identity.id === npcId)?.residentialVisit).toMatchObject({ phase: "inside", enteredMinute: minute });
    const exiting = applyNpcResidentialVisitCommand(inside, { kind: "begin-exit", npcId, portal, minute, atInteriorThreshold: true });
    expect(applyNpcResidentialVisitCommand(exiting, { kind: "confirm-exit", npcId, portal, minute, outsideGate: false })).toBe(exiting);
    const outside = applyNpcResidentialVisitCommand(exiting, { kind: "confirm-exit", npcId, portal, minute, outsideGate: true });
    expect(outside.agents.find((item) => item.identity.id === npcId)?.residentialVisit).toBeUndefined();
  });
  it("rejects wrong compound, unauthorized resident and stale clock", () => {
    const { state, portal, npcId, minute } = fixture();
    const agent = state.agents.find((item) => item.identity.id === npcId)!;
    const wrongHome = { ...state, agents: state.agents.map((item) => item.identity.id === npcId
      ? { ...item, residentialHome: { ...agent.residentialHome!, compoundId: "other-home" } } : item) };
    expect(applyNpcResidentialVisitCommand(wrongHome, { kind: "begin-entry", npcId, portal, minute, atCourtyardApproach: true })).toBe(wrongHome);
    const unauthorized = { ...portal, restStation: { ...portal.restStation, authorizedNpcIds: ["someone-else"] } };
    expect(applyNpcResidentialVisitCommand(state, { kind: "begin-entry", npcId, portal: unauthorized, minute, atCourtyardApproach: true })).toBe(state);
    expect(applyNpcResidentialVisitCommand(state, { kind: "begin-entry", npcId, portal, minute: minute + 1, atCourtyardApproach: true })).toBe(state);
  });
});
