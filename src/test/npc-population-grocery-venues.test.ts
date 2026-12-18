import { mallStopById, canWalkInMallComplex } from "@/game/osun-mall-complex";
import { MALL_GROCERY_STOP, MALL_GROCERY_CHECKOUT_LEG } from "@/game/npc-population-grocery-venues";
import { describe, it, expect } from "vitest";
import { mallGroceryLegs, fishGroceryLegs } from "@/game/npc-population-grocery-venues";
import { MALL_ENTRANCE, MALL_TILL_QUEUE } from "@/game/osun-mall-layout";
import { FISH_MARKET, fishMarketFixtures } from "@/game/fish-market-lot";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { groceryCheckoutOwner, groceryVisitLegs, recordGroceryVisitCheckpoint } from "@/game/npc-population-grocery-visit";
describe("grocery venue access", () => {
  it("walks from the entrance to the grocery stop on the ground floor and back", () => {
    const legs = mallGroceryLegs()!;
    expect(legs).toHaveLength(2);
    expect(legs[MALL_GROCERY_CHECKOUT_LEG]?.target).toEqual(MALL_GROCERY_STOP);
    expect(legs.at(-1)?.target).toEqual(mallStopById.entrance.point);
    expect(canWalkInMallComplex(0, MALL_GROCERY_STOP)).toBe(true);
    expect(legs[0]?.route.every((point) => canWalkInMallComplex(0, point))).toBe(true);
  });
  it("requires actual fish counter and weighing routes with both door crossings", () => {
    for (const counter of ["fresh", "smoked"] as const) {
      const legs = fishGroceryLegs(counter);
      expect(legs?.[2]?.target).toEqual(fishMarketFixtures.find((f) => f.id === counter)?.approach);
      expect(legs?.filter((l) => l.kind === "door").length).toBe(2);
      expect(legs?.at(-1)?.target).toEqual(FISH_MARKET.spawn);
    }
  });
});


describe("grocery checkout ownership", () => {

  it("releases the checkout queue without recording a purchase when access is unavailable", () => {
    const runtime = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const resident = runtime.agents.find((agent) => agent.identity.source === "generated")!;
    const scene = { kind: "venue" as const, districtId: "okefia", locationSlug: "osun-mall", landmarkId: "osun-mall" };
    const leg = groceryVisitLegs("mall")![MALL_GROCERY_CHECKOUT_LEG]!;
    const waypoint = leg.route.length - 1;
    const target = leg.route[waypoint]!;
    const decisionMinute = (runtime.time.day - 1) * 1440 + runtime.time.hour * 60 + runtime.time.minute;
    const visit = {
      kind: "mall" as const,
      leg: MALL_GROCERY_CHECKOUT_LEG,
      waypoint,
      position: target,
      decisionMinute,
      queueOrder: 0,
    };
    const agent = {
      ...resident,
      location: { endpoint: { destination: scene, accessCell: [0, 0] as const }, journey: null },
      destination: scene,
      effectiveDecision: { activity: "shop", place: "market", reason: "schedule", startedAt: decisionMinute } as const,
      groceryVisit: visit,
    };
    const state = { ...runtime, agents: [agent] };
    const result = recordGroceryVisitCheckpoint(
      state, agent.identity.id, visit, target, true, null, [],
    );
    const updated = result.agents.find((item) => item.identity.id === agent.identity.id)!;
    expect(updated.groceryVisit).toBeUndefined();
    expect(updated.completedEconomyIds).toEqual(agent.completedEconomyIds);
    expect(updated.location?.endpoint.destination.kind).toBe("district");
  });

  it("serves FIFO queue order first and breaks equal-order ties by stable NPC ID", () => {
    const runtime = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const residents = runtime.agents.filter((agent) => agent.identity.source === "generated").slice(0, 3);
    const [first, second, third] = residents;
    if (!first || !second || !third) throw new Error("Expected three generated NPCs in the population fixture");
    const visit = (decisionMinute: number, queueOrder: number) => ({
      kind: "mall" as const,
      leg: 0,
      waypoint: 0,
      position: MALL_GROCERY_STOP,
      decisionMinute,
      queueOrder,
    });
    const state = {
      ...runtime,
      agents: [
        { ...first, groceryVisit: visit(120, 0) },
        { ...second, groceryVisit: visit(120, 0) },
        { ...third, groceryVisit: visit(1, 1) },
      ],
    };
    const expected = [first, second].sort((a, b) => a.identity.id.localeCompare(b.identity.id))[0]!.identity.id;
    expect(groceryCheckoutOwner(state, "mall")).toBe(expected);
    expect(groceryCheckoutOwner(state, "fish")).toBeNull();
  });
});
