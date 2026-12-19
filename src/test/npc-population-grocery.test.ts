import { describe, expect, it } from "vitest";
import { ojaObaGroceryShopSlug } from "@/game/npc-population-grocery";
import { ojaObaSectors, ojaObaStalls } from "@/game/oja-oba-market";
import { compareGroceryQueueOrder, groceryQueuePositionClear } from "@/game/npc-population-grocery-visit";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { purchaseAtOjaObaGroceryStall } from "@/game/npc-population-grocery";
import type { PopulationVenueExecution } from "@/game/npc-population-scene";

describe("Oja-Oba grocery storefront binding", () => {
  it("maps only real food stalls to their existing shop identifiers", () => {
    for (const stall of ojaObaStalls) {
      expect(ojaObaGroceryShopSlug(stall.id)).toBe(
        stall.sector === "produce" || stall.sector === "staples"
          ? ojaObaSectors[stall.sector].shopSlug : null,
      );
    }
    expect(ojaObaGroceryShopSlug("unregistered-stall")).toBeNull();
  });
});


describe("Oja-Oba grocery purchase execution", () => {
  const base = createPopulationRuntime("player", INITIAL_GAME_TIME);
  const generated = base.agents.find((agent) => agent.identity.source === "generated")!;
  const minute = (base.time.day - 1) * 1440 + base.time.hour * 60 + base.time.minute;
  const scene = { kind: "venue", districtId: "oja-oba", locationSlug: "oja-oba", landmarkId: "oja-oba-market" } as const;
  const execution: PopulationVenueExecution = {
    scene,
    activity: "shop",
    startedAt: minute - 1,
    decisionMinute: minute - 1,
    assignment: {
      npcId: generated.identity.id,
      fixtureId: "produce-0",
      task: { label: "Shop", motion: "Idle", fixtureKinds: ["counter"] },
      route: [[0, 0]],
      target: ojaObaStalls.find((stall) => stall.id === "produce-0")!.approach,
    },
  };
  const resident = {
    ...generated,
    destination: scene,
    location: { endpoint: { destination: scene, accessCell: [0, 0] as const }, journey: null },
    effectiveDecision: { activity: "shop", place: "market", reason: "schedule", startedAt: minute } as const,
    venueExecution: execution,
  };
  const state = { ...base, agents: [resident] };

  it("rejects an execution that started under an earlier shop decision", () => {
    expect(purchaseAtOjaObaGroceryStall(
      state, execution, "location", [], execution.assignment.target, true, minute,
    )).toBe(state);
  });

  it("rejects authored social NPCs from the generated grocery purchase adapter", () => {
    const authored = { ...resident, identity: { ...resident.identity, source: "social" as const } };
    const authoredState = { ...base, agents: [authored] };
    const authoredExecution = { ...execution, assignment: { ...execution.assignment, npcId: authored.identity.id } };
    const result = purchaseAtOjaObaGroceryStall(
      authoredState, authoredExecution, "location", [], execution.assignment.target, true, minute,
    );
    expect(result).toBe(authoredState);
  });
});


describe("grocery live queue spacing", () => {
  it("uses the same stable service order for actor movement and checkout ownership", () => {
    const later = { queueOrder: 2, decisionMinute: 10, npcId: "npc-b" };
    const earlier = { queueOrder: 1, decisionMinute: 20, npcId: "npc-z" };
    const tieBreak = { queueOrder: 1, decisionMinute: 20, npcId: "npc-a" };
    expect([later, earlier, tieBreak].sort(compareGroceryQueueOrder)).toEqual([
      tieBreak,
      earlier,
      later,
    ]);
  });

  it("blocks a shopper from closing the gap to a live resident", () => {
    expect(groceryQueuePositionClear([2.2, 1], [1, 1], [[3, 1]])).toBe(false);
  });

  it("blocks a shortcut that cuts inside a tight corner", () => {
    expect(groceryQueuePositionClear([0.5, 0], [0, 0], [[1.5, 0.5]])).toBe(false);
  });

  it("allows forward movement when it increases separation from the resident ahead", () => {
    expect(groceryQueuePositionClear([1.4, 1], [1.1, 1], [[2.8, 1]])).toBe(true);
  });

  it("allows movement once the minimum live spacing is maintained", () => {
    expect(groceryQueuePositionClear([1.4, 1], [1, 1], [[3, 1]])).toBe(true);
  });

  it("allows a shopper to move away from a nearby resident without waiting for full clearance", () => {
    expect(groceryQueuePositionClear([0.2, 0], [0.5, 0], [[0, 0]])).toBe(true);
  });

  it("checks every live shopper, not only the next checkout owner", () => {
    expect(groceryQueuePositionClear([1, 0], [0, 0], [[2, 0], [1.8, 0]])).toBe(false);
  });
});
