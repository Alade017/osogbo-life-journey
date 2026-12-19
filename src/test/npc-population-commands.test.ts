import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME, advanceGameTime } from "@/lib/game-time";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import {
  runtimeSocialAction,
  runtimeCompleteNpcWork,
  runtimeNpcPurchase,
  runtimeNpcVehiclePurchase,
  runtimeNpcHousePurchase,
  assignPopulationResidentialHomes,
} from "@/game/npc-population-commands";
import type { PopulationVenueExecution } from "@/game/npc-population-scene";

const scene = {
  kind: "venue",
  districtId: "oja-oba",
  locationSlug: "oja-oba",
  landmarkId: "oja-oba-market",
} as const;
const base = createPopulationRuntime("player", INITIAL_GAME_TIME);
const worker = base.agents.find((a) => a.identity.category === "worker")!;
const npcId = worker.identity.id;
const decision = {
  activity: "work",
  place: "workplace",
  reason: "schedule",
  startedAt: 420,
} as const;
const agent = {
  ...worker,
  location: { endpoint: { destination: scene, accessCell: [0, 0] as const }, journey: null },
  destination: scene,
  effectiveDecision: decision,
};
const state = { ...base, agents: [agent] };
const context = { scene, distance: 1, maxDistance: 2, available: true, moving: false };
const execution: PopulationVenueExecution = {
  scene,
  activity: "work",
  startedAt: 420,
  assignment: {
    npcId,
    fixtureId: "stall",
    task: { label: "Work", motion: "Work", fixtureKinds: ["counter"] },
    route: [[0, 0]],
    target: [0, 0],
  },
};
describe("population commands", () => {
  it("updates only the targeted relationship and rejects distant or repeated interactions", () => {
    const first = runtimeSocialAction(state, npcId, "greet", context);
    expect(first.accepted).toBe(true);
    expect(first.state.agents[0]!.relationship.friendship).toBe(2);
    expect(runtimeSocialAction(first.state, npcId, "greet", context).state).toBe(first.state);
    expect(runtimeSocialAction(state, npcId, "greet", { ...context, distance: 3 }).state).toBe(
      state,
    );
  });
  it("credits confirmed work once across game minutes", () => {
    const evidence = { completed: true, completedMinute: 480, requiredMinutes: 60, pay: 3500 };
    expect(
      runtimeCompleteNpcWork(state, npcId, execution, { ...evidence, completed: false }).state,
    ).toBe(state);
    const paid = runtimeCompleteNpcWork(state, npcId, execution, evidence);
    expect(paid.accepted).toBe(true);
    expect(paid.state.agents[0]!.budget.cash).toBe(worker.budget.cash + 3500);
    expect(
      runtimeCompleteNpcWork(
        { ...paid.state, time: advanceGameTime(state.time, 5) },
        npcId,
        execution,
        { ...evidence, completedMinute: 485 },
      ).accepted,
    ).toBe(false);
  });

  it("assigns only generated residents to verified same-district compounds and is idempotent", () => {
    const generated = base.agents.find((item) => item.identity.source === "generated")!;
    const districtId = generated.identity.homeDistrictId!;
    const assignment = {
      npcId: generated.identity.id,
      compoundId: `${districtId}:district-scene:compound-a`,
      sceneSlug: "district-scene",
      districtId,
      approach: { x: 12, y: 18 },
      entrance: { x: 10, y: 18 },
      entranceIndex: 0,
    } as const;
    const assigned = assignPopulationResidentialHomes(base, [assignment]);
    const resident = assigned.agents.find((item) => item.identity.id === generated.identity.id)!;
    expect(resident.residentialHome).toEqual(assignment);
    expect(resident.ownedHome).toBeNull();
    expect(assignPopulationResidentialHomes(assigned, [assignment])).toBe(assigned);
    const purchasedMapping = {
      compoundId: `${districtId}:district-scene:purchased-lot`,
      obstacleId: "purchased-lot",
      sceneSlug: "district-scene",
      districtId,
    };
    const owned = {
      ...generated,
      residentialHome: assignment,
      ownedHome: {
        propertyId: "purchased-listing",
        houseTypeId: "bungalow",
        districtId,
        purchasePrice: 250_000,
        purchasedAtMinute: 20,
        residenceMapping: purchasedMapping,
      },
    };
    const ownedState = { ...base, agents: [owned] };
    const purchasedAssignment = {
      ...assignment,
      compoundId: purchasedMapping.compoundId,
    };
    const moved = assignPopulationResidentialHomes(ownedState, [purchasedAssignment]);
    expect(moved.agents[0]!.residentialHome).toEqual(purchasedAssignment);
    const returningToMappedHome = assignPopulationResidentialHomes({
      ...ownedState,
      agents: [{ ...owned, neighborhoodReturn: { sceneSlug: purchasedMapping.sceneSlug, status: "walking" as const } }],
    }, [purchasedAssignment]);
    expect(returningToMappedHome.agents[0]!.residentialHome).toEqual(purchasedAssignment);
    const unsafeReturn = assignPopulationResidentialHomes({
      ...ownedState,
      agents: [{ ...owned, neighborhoodReturn: { sceneSlug: "another-scene", status: "walking" as const } }],
    }, [purchasedAssignment]);
    expect(unsafeReturn.agents[0]!.residentialHome).toEqual(assignment);
    expect(assignPopulationResidentialHomes(base, [{
      ...assignment,
      districtId: "not-a-district" as typeof districtId,
    }])).toBe(base);
    expect(assignPopulationResidentialHomes(base, [{
      ...assignment,
      npcId: worker.identity.id,
    }])).toBe(base);
  });

  it("records PrimeRide ownership only for an NPC physically shopping at the dealership", () => {
    const dealership = {
      kind: "venue",
      districtId: "olaiya",
      locationSlug: "car-dealership",
      landmarkId: "car-dealership",
    } as const;
    const shopper = {
      ...agent,
      location: {
        endpoint: { destination: dealership, accessCell: [0, 0] as const },
        journey: null,
      },
      destination: dealership,
      effectiveDecision: { ...decision, activity: "shop" as const, place: "market" as const },
      reaction: "routine" as const,
    };
    const dealershipState = { ...base, agents: [shopper] };
    const offer = {
      model_id: "civic-1998",
      name: "Honda Civic",
      price: 1_000,
      is_active: true,
    } as const;

    const bought = runtimeNpcVehiclePurchase(
      dealershipState,
      npcId,
      dealership,
      offer,
      "vehicle-order-1",
    );
    expect(bought.accepted).toBe(true);
    expect(bought.state.agents[0]!.ownedVehicles).toHaveLength(1);
    expect(bought.state.agents[0]!.ownedVehicles[0]!.modelId).toBe("civic-1998");
    expect(bought.state.agents[0]!.budget.cash).toBe(shopper.budget.cash - offer.price);
    expect(
      runtimeNpcVehiclePurchase(
        bought.state,
        npcId,
        dealership,
        offer,
        "vehicle-order-1",
      ).accepted,
    ).toBe(false);
    expect(
      runtimeNpcVehiclePurchase(
        dealershipState,
        npcId,
        scene,
        offer,
        "vehicle-order-2",
      ).accepted,
    ).toBe(false);
    expect(
      runtimeNpcVehiclePurchase(
        dealershipState,
        npcId,
        dealership,
        { ...offer, model_id: "korope" },
        "vehicle-order-3",
      ).accepted,
    ).toBe(false);
  });
  it("requires a shopping intention and rejects repeated purchases", () => {
    const offers = [{ id: "food", category: "food", price: 100, available: true }] as const;
    expect(runtimeNpcPurchase(state, npcId, scene, offers, "food", "purchase-1").accepted).toBe(
      false,
    );
    const shopping = {
      ...state,
      agents: [
        {
          ...agent,
          effectiveDecision: { ...decision, activity: "shop" as const, place: "market" as const },
        },
      ],
    };
    const bought = runtimeNpcPurchase(shopping, npcId, scene, offers, "food", "purchase-1");
    expect(bought.accepted).toBe(true);
    expect(
      runtimeNpcPurchase(bought.state, npcId, scene, offers, "food", "purchase-1").accepted,
    ).toBe(false);
  });

  it("records an NPC house purchase only after confirmed arrival in its assigned district", () => {
    const districtId = worker.identity.homeDistrictId!;
    const districtScene = {
      kind: "district",
      districtId,
      locationSlug: null,
      landmarkId: null,
    } as const;
    const resident = {
      ...worker,
      budget: { ...worker.budget, cash: 200_000 },
      location: { endpoint: { destination: districtScene, accessCell: [0, 0] as const }, journey: null },
      destination: districtScene,
      effectiveDecision: { ...decision, activity: "shop" as const, place: "market" as const },
      reaction: "routine" as const,
    };
    const residenceState = { ...base, agents: [resident] };
    const offer = {
      propertyId: "npc-home-listing-1",
      houseTypeId: "bungalow",
      districtId,
      purchasePrice: 100_000,
      active: true,
      residenceMapping: {
        compoundId: `${districtId}:district-scene:compound-a`,
        obstacleId: "compound-a",
        sceneSlug: "district-scene",
        districtId,
      },
    } as const;
    const evidence = {
      propertyId: offer.propertyId,
      districtId,
      compoundId: offer.residenceMapping.compoundId,
      sceneSlug: offer.residenceMapping.sceneSlug,
      minute: (base.time.day - 1) * 1440 + base.time.hour * 60 + base.time.minute,
      arrived: true,
    };
    expect(runtimeNpcHousePurchase(residenceState, npcId, offer, "home-1", {
      ...evidence, arrived: false,
    }).accepted).toBe(false);
    expect(runtimeNpcHousePurchase(residenceState, npcId, offer, "home-1", {
      ...evidence, compoundId: "wrong-compound",
    }).accepted).toBe(false);
    expect(runtimeNpcHousePurchase(residenceState, npcId, {
      ...offer, residenceMapping: null,
    }, "home-unmapped", evidence).accepted).toBe(false);
    const purchased = runtimeNpcHousePurchase(residenceState, npcId, offer, "home-1", evidence);
    expect(purchased.accepted).toBe(true);
    expect(purchased.state.agents[0]!.ownedHome).toMatchObject({
      propertyId: offer.propertyId,
      houseTypeId: offer.houseTypeId,
      districtId,
    });
    expect(purchased.state.agents[0]!.budget.cash).toBeLessThan(resident.budget.cash);
    expect(runtimeNpcHousePurchase(purchased.state, npcId, offer, "home-1", evidence).accepted).toBe(false);
  });
});
