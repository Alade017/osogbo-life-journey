import { describe, expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import { NPC_POPULATION } from "@/game/npc-population";
import {
  resolvePopulationDestination,
  planPopulationLocalMovement,
  stepPopulationLocalMovement,
} from "@/game/npc-population-movement";

const npc = NPC_POPULATION.find((npc) => npc.source === "generated" && npc.category === "student")!;
const navigation = {
  bounds: { left: 0, top: 0, width: 300, height: 300 },
  occupied: [],
  gridSize: 20,
  arrivalTolerance: 1,
  minimumSeparation: 2,
};
describe("population movement", () => {
  it("resolves stable authored destinations and rejects unavailable places", () => {
    const decision = {
      activity: "study",
      place: "campus",
      reason: "schedule",
      startedAt: 0,
    } as const;
    const destination = resolvePopulationDestination(npc, decision, () => true);
    expect(destination?.locationSlug).toBe("student-district");
    expect(destination?.landmarkId).toBe("uniosun-main-campus");
    expect(resolvePopulationDestination(npc, decision, () => true)).toEqual(destination);
    expect(resolvePopulationDestination(npc, decision, () => false)).toBeNull();
  });
  it("resolves recreation to the canonical Freedom Park landmark in Old Garage", () => {
    const generated = NPC_POPULATION.find((item) => item.source === "generated")!;
    const parkResident = { ...generated, homeDistrictId: "old-garage" };
    const destination = resolvePopulationDestination(
      parkResident,
      { activity: "recreation", place: "park", reason: "schedule", startedAt: 0 },
      (slug) => slug === "freedom-park",
    );
    expect(destination).toEqual({
      kind: "venue",
      districtId: "old-garage",
      locationSlug: "freedom-park",
      landmarkId: "freedom-park",
    });
  });
  it("leaves restroom and individual home assignment unresolved", () => {
    expect(
      resolvePopulationDestination(
        npc,
        { activity: "toilet", place: "restroom", reason: "bladder", startedAt: 0 },
        () => true,
      ),
    ).toBeNull();
    expect(
      resolvePopulationDestination(
        npc,
        { activity: "sleep", place: "home", reason: "schedule", startedAt: 0 },
        () => true,
      ),
    ).toMatchObject({ kind: "district", locationSlug: null });
  });
  it("advances on a clear route without exceeding movement budget", () => {
    let state = planPopulationLocalMovement({ x: 60, y: 60 }, { x: 160, y: 60 }, navigation);
    expect(state.status).toBe("walking");
    for (let i = 0; i < 100 && state.status === "walking"; i++) {
      const next = stepPopulationLocalMovement(state, navigation, [], 5);
      expect(
        Math.hypot(next.position.x - state.position.x, next.position.y - state.position.y),
      ).toBeLessThanOrEqual(5.00001);
      state = next;
    }
    expect(state.status).toBe("arrived");
  });
  it("does not teleport when the route cannot be planned", () => {
    const blocked = { ...navigation, occupied: [{ left: 120, top: 0, width: 40, height: 300 }] };
    const start = { x: 60, y: 60 };
    const state = planPopulationLocalMovement(start, { x: 220, y: 60 }, blocked);
    expect(state.status).toBe("blocked");
    expect(stepPopulationLocalMovement(state, blocked, [], 5).position).toEqual(start);
  });
});
