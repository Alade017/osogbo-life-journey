import { describe, expect, it } from "vitest";
import { fuelMartVisitLegs, initializeFuelMartPopulation, observeFuelMartTakeawayMeal, recordFuelMartCheckpoint } from "@/game/npc-population-fuel-mart";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { INITIAL_GAME_TIME, advanceGameTime } from "@/lib/game-time";
import { FUEL_AND_GO, martFixtures } from "@/game/fuel-and-go-lot";
import { FUEL_AND_GO_AREA } from "@/game/neighborhood-model";

const base = createPopulationRuntime("player", INITIAL_GAME_TIME);
const generated = base.agents.find((item) => item.identity.source === "generated")!;
const scene = { kind: "venue", districtId: "oke-fia", locationSlug: "fuel-and-go", landmarkId: "fuel-and-go" } as const;
const checkout = martFixtures.find((item) => item.id === "checkout")!.approach;
const meal = { itemId: "snack-meal", name: "Ready meal", quantity: 1, preparation: "consumable" as const,
  mealEffect: { hungerRestore: 30, durationMinutes: 3 } };
const now = (base.time.day - 1) * 1440 + base.time.hour * 60 + base.time.minute;
const takeawayAgent = {
  ...generated,
  destination: scene,
  location: { endpoint: { destination: scene, accessCell: [0, 0] as const }, journey: null },
  effectiveDecision: { activity: "eat", place: "work", reason: "schedule", startedAt: now - 5 } as const,
  needs: { ...generated.needs, hunger: 20 },
  foodInventory: [meal],
  fuelMartVisit: { leg: 3, waypoint: 0, position: checkout, decisionMinute: now - 5, takingMeal: true },
};
const takeawayState = { ...base, agents: [takeawayAgent] };

describe("Fuel & Go round trip", () => {
  it("does not spawn an NPC in the venue without confirmed arrival at its authored neighborhood entrance", () => {
    const resident = base.agents.find(
      (agent) => agent.identity.source === "generated" && agent.identity.homeDistrictId === "oke-fia",
    )!;
    const state = { ...base, agents: [resident] };
    const access = {
      facility: {
        id: "fuel-and-go",
        label: "Fuel & Go",
        destination: scene,
        zoneId: null,
        purposes: ["ready-to-eat", "groceries"] as const,
        requiresCatalogue: true,
      },
      locationId: "fuel-location",
      shopIds: [],
    };
    const entrance = FUEL_AND_GO_AREA.paths?.find(
      (path) => path.id === "fuel-forecourt-walkway",
    )?.from;
    expect(entrance).toBeDefined();
    const roads = [{
      landmarkId: "fuel-and-go",
      locationSlug: "fuel-and-go",
      districtId: "oke-fia",
      roadCells: [[1, 1] as const],
      entranceVerified: false,
      neighborhoodApproachVerified: false,
      neighborhoodApproach: null,
    }];
    expect(initializeFuelMartPopulation(state, access, roads, () => true, [10, 10], [])).toBe(state);
  });

  it("holds the NPC at checkout when a valid takeaway meal is available", () => {
    const legs = fuelMartVisitLegs()!;
    const checkoutWaypoint = legs[3]!.route.length - 1;
    const atCheckout = {
      ...takeawayAgent,
      fuelMartVisit: {
        leg: 3, waypoint: checkoutWaypoint, position: checkout, decisionMinute: now - 5,
      },
    };
    const state = { ...base, agents: [atCheckout] };
    const updated = recordFuelMartCheckpoint(
      state, generated.identity.id, now - 5, 3, checkoutWaypoint, checkout, true, null, [],
    );
    expect(updated.agents[0]?.fuelMartVisit?.takingMeal).toBe(true);
    expect(updated.agents[0]?.fuelMartVisit?.leg).toBe(3);
  });

  it("consumes a takeaway meal only after its uninterrupted duration and then starts the exit route", () => {
    let state = takeawayState;
    for (let elapsed = 0; elapsed <= 3; elapsed += 1) {
      if (elapsed > 0) state = { ...state, time: advanceGameTime(state.time, 1) };
      const minute = (state.time.day - 1) * 1440 + state.time.hour * 60 + state.time.minute;
      state = observeFuelMartTakeawayMeal(state, generated.identity.id, now - 5, minute, true);
    }
    const updated = state.agents[0]!;
    expect(updated.foodInventory).toEqual([]);
    expect(updated.needs.hunger).toBe(50);
    expect(updated.fuelMartVisit?.takingMeal).toBeUndefined();
    expect(updated.fuelMartVisit?.leg).toBe(4);
  });

  it("restarts takeaway duration after the checkout is interrupted", () => {
    const first = observeFuelMartTakeawayMeal(takeawayState, generated.identity.id, now - 5, now, true);
    const interruptedState = { ...first, time: advanceGameTime(first.time, 1) };
    const interruptedMinute = (interruptedState.time.day - 1) * 1440 + interruptedState.time.hour * 60 + interruptedState.time.minute;
    const interrupted = observeFuelMartTakeawayMeal(interruptedState, generated.identity.id, now - 5, interruptedMinute, false);
    expect(interrupted.agents[0]?.fuelMartVisit?.mealProgress).toBeUndefined();
    const resumedState = { ...interrupted, time: advanceGameTime(interrupted.time, 1) };
    const resumedMinute = (resumedState.time.day - 1) * 1440 + resumedState.time.hour * 60 + resumedState.time.minute;
    const resumed = observeFuelMartTakeawayMeal(resumedState, generated.identity.id, now - 5, resumedMinute, true);
    expect(resumed.agents[0]?.foodInventory).toEqual([meal]);
    expect(resumed.agents[0]?.needs.hunger).toBe(20);
    expect(resumed.agents[0]?.fuelMartVisit?.mealProgress?.startedMinute).toBe(resumedMinute);
  });

  it("includes both doorway crossings, checkout and return to the authored spawn", () => {
    const legs = fuelMartVisitLegs();
    expect(legs).not.toBeNull();
    expect(legs?.filter((leg) => leg.kind === "door").map((leg) => leg.target)).toEqual([FUEL_AND_GO.shop,FUEL_AND_GO.porch]);
    expect(legs?.[3]?.target).toEqual(martFixtures.find((item) => item.id === "checkout")?.approach);
    expect(legs?.at(-1)?.target).toEqual(FUEL_AND_GO.spawn);
  });
  it("rejects stale or non-generated checkout meal observations", () => {
    const wrongLeg = {
      ...takeawayAgent,
      fuelMartVisit: { ...takeawayAgent.fuelMartVisit!, leg: 4 },
    };
    const wrongLegState = { ...base, agents: [wrongLeg] };
    expect(observeFuelMartTakeawayMeal(wrongLegState, generated.identity.id, now - 5, now, true)).toBe(wrongLegState);

    const wrongPosition = {
      ...takeawayAgent,
      fuelMartVisit: { ...takeawayAgent.fuelMartVisit!, position: FUEL_AND_GO.spawn },
    };
    const wrongPositionState = { ...base, agents: [wrongPosition] };
    expect(observeFuelMartTakeawayMeal(wrongPositionState, generated.identity.id, now - 5, now, true)).toBe(wrongPositionState);

    const authored = { ...takeawayAgent, identity: { ...takeawayAgent.identity, source: "social" as const } };
    const authoredState = { ...base, agents: [authored] };
    expect(observeFuelMartTakeawayMeal(authoredState, generated.identity.id, now - 5, now, true)).toBe(authoredState);
  });

});
