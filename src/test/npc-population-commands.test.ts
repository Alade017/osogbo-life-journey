import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME, advanceGameTime } from "@/lib/game-time";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import {
  runtimeSocialAction,
  runtimeCompleteNpcWork,
  runtimeNpcPurchase,
  runtimeNpcCataloguePurchase,
  runtimeNpcFuelMartCataloguePurchase,
  runtimeNpcMallCataloguePurchase,
} from "@/game/npc-population-commands";
import type { PopulationFoodCatalogueRow } from "@/game/npc-population-food-catalogue";
import type { PopulationVenueExecution } from "@/game/npc-population-scene";
import { mallStopById } from "@/game/osun-mall-complex";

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
  identity: { ...worker.identity, employment: { jobId: "job-1", jobSlug: "market-sales-assistant", jobTitle: "Market Sales Assistant", salary: 3500, locationId: "location-1", locationSlug: "oja-oba", placeSlug: "market-stall", districtId: "oja-oba", landmarkId: "oja-oba-market", shiftStartHour: 7, shiftEndHour: 8, durationMinutes: 60 } },
  location: { endpoint: { destination: scene, accessCell: [0, 0] as const }, journey: null },
  destination: scene,
  effectiveDecision: decision,
  lastVenueCompletion: {
    id: JSON.stringify([npcId, scene.landmarkId, "stall", "work", 420]),
    scene,
    fixtureId: "stall",
    activity: "work",
    verifiedMinutes: 60,
    completedMinute: 480,
  },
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
  it("records Osun Mall non-food purchases only at the queued supermarket stop", () => {
    const now = (state.time.day - 1) * 1440 + state.time.hour * 60 + state.time.minute;
    const mallScene = {
      kind: "venue" as const, districtId: "olaiya",
      locationSlug: "osun-mall", landmarkId: "osun-mall",
    };
    const stop = mallStopById.supermarket.point;
    const mallAgent = {
      ...agent,
      location: { endpoint: { destination: mallScene, accessCell: [0, 0] as const }, journey: null },
      destination: mallScene,
      effectiveDecision: { ...decision, activity: "shop" as const, place: "market" as const, startedAt: now },
      groceryVisit: { kind: "mall" as const, leg: 0, waypoint: 0, position: stop,
        decisionMinute: now, queueOrder: 0 },
    };
    const mallState = { ...state, agents: [mallAgent] };
    const row: PopulationFoodCatalogueRow = {
      id: "mall-household-offer", is_available: true, buy_price: 450,
      minimum_quantity: 1, stock: 2,
      item: {
        id: "storage-basket", slug: "storage-basket", name: "Storage Basket",
        category: "household", icon: "basket", usable: false, effects: null,
        buy_price: 450, max_stack: 5, stackable: true,
      },
      shop: {
        id: "mall-wholesale", slug: "osun-mall-wholesale", location_id: "mall-location",
        is_open: true, opening_hour: 0, closing_hour: 23,
      },
    };
    const access = {
      facility: { id: "osun-mall", label: "Osun Mall", destination: mallScene, zoneId: null,
        purposes: ["groceries", "ready-to-eat"] as const, requiresCatalogue: true },
      locationId: "mall-location", shopIds: ["mall-wholesale"],
    };
    const evidence = { minute: now, position: stop, stationAvailable: true };
    const bought = runtimeNpcMallCataloguePurchase(
      mallState, npcId, row, "mall-purchase-1", access, evidence,
    );
    expect(bought.accepted).toBe(true);
    expect(bought.state.agents[0]?.ownedItems?.[0]).toMatchObject({
      itemId: "storage-basket", quantity: 1, name: "Storage Basket",
    });
    expect(bought.state.agents[0]?.budget.cash).toBe(agent.budget.cash - 450);
    expect(runtimeNpcMallCataloguePurchase(
      bought.state, npcId, row, "mall-purchase-1", access, evidence,
    ).accepted).toBe(false);
    expect(runtimeNpcMallCataloguePurchase(
      mallState, npcId, { ...row, shop: { ...row.shop!, slug: "other-shop" } },
      "wrong-shop", access, evidence,
    ).accepted).toBe(false);
    expect(runtimeNpcMallCataloguePurchase(
      mallState, npcId, row, "wrong-position", access, { ...evidence, position: [0, 0] as const },
    ).accepted).toBe(false);
  });

  it("records Fuel & Go custom-checkout purchases only for an active shop visit", () => {
    const now = (state.time.day - 1) * 1440 + state.time.hour * 60 + state.time.minute;
    const fuelScene = {
      kind: "venue" as const, districtId: "olaiya",
      locationSlug: "fuel-and-go", landmarkId: "fuel-and-go",
    };
    const fuelAgent = {
      ...agent,
      location: { endpoint: { destination: fuelScene, accessCell: [0, 0] as const }, journey: null },
      destination: fuelScene,
      effectiveDecision: { ...decision, activity: "shop" as const, place: "market" as const, startedAt: now },
      fuelMartVisit: { leg: 3, waypoint: 0, position: [4.5, -5] as const, decisionMinute: now },
    };
    const fuelState = { ...state, agents: [fuelAgent] };
    const row: PopulationFoodCatalogueRow = {
      id: "fuel-mart-household-offer", is_available: true, buy_price: 300,
      minimum_quantity: 1, stock: 2,
      item: {
        id: "batteries", slug: "aa-batteries", name: "AA Batteries",
        category: "electronics", icon: "battery", usable: false, effects: null,
        buy_price: 300, max_stack: 10, stackable: true,
      },
      shop: {
        id: "fuel-mart-shop", slug: "fuel-and-go-forecourt", location_id: "fuel-location",
        is_open: true, opening_hour: 0, closing_hour: 23,
      },
    };
    const access = {
      facility: { id: "fuel-and-go", label: "Fuel & Go", destination: fuelScene, zoneId: null,
        purposes: ["ready-to-eat", "groceries"] as const, requiresCatalogue: true },
      locationId: "fuel-location", shopIds: ["fuel-mart-shop"],
    };
    const evidence = { minute: now, position: [4.5, -5] as const, stationAvailable: true };
    const bought = runtimeNpcFuelMartCataloguePurchase(
      fuelState, npcId, row, "fuel-mart-purchase-1", access, evidence,
    );
    expect(bought.accepted).toBe(true);
    expect(bought.state.agents[0]?.ownedItems).toEqual([{
      itemId: "batteries", name: "AA Batteries", quantity: 1, maxStack: 10, stackable: true,
    }]);
    expect(bought.state.agents[0]?.budget.cash).toBe(agent.budget.cash - 300);
    expect(bought.state.npcShopStockPurchases).toEqual([
      { offerId: "fuel-mart-household-offer", quantity: 1 },
    ]);
    expect(runtimeNpcFuelMartCataloguePurchase(
      bought.state, npcId, row, "fuel-mart-purchase-1", access, evidence,
    ).accepted).toBe(false);
    expect(runtimeNpcFuelMartCataloguePurchase(
      fuelState, npcId, { ...row, shop: { ...row.shop!, slug: "different-shop" } },
      "wrong-shop", access, evidence,
    ).accepted).toBe(false);
    expect(runtimeNpcFuelMartCataloguePurchase(
      fuelState, npcId, { ...row, stock: 0 }, "out-of-stock", access, evidence,
    ).accepted).toBe(false);
    expect(runtimeNpcFuelMartCataloguePurchase(
      fuelState, npcId, row, "wrong-position", access, { ...evidence, position: [0, 0] as const },
    ).accepted).toBe(false);
  });

  it("updates only the targeted relationship and rejects distant or repeated interactions", () => {
    const first = runtimeSocialAction(state, npcId, "greet", context);
    expect(first.accepted).toBe(true);
    expect(first.state.agents[0]!.relationship.friendship).toBe(2);
    expect(runtimeSocialAction(first.state, npcId, "greet", context).state).toBe(first.state);
    expect(runtimeSocialAction(state, npcId, "greet", { ...context, distance: 3 }).state).toBe(
      state,
    );
  });
  it("requires observer-confirmed completion and credits a work event once", () => {
    const evidence = { completed: true, completedMinute: 480, requiredMinutes: 60, pay: 3500,
      workplaceLocationId: agent.identity.employment!.locationId,
      workplacePlaceSlug: agent.identity.employment!.placeSlug };
    const withoutObserver = { ...state, agents: [{ ...agent, lastVenueCompletion: undefined }] };
    expect(runtimeCompleteNpcWork(withoutObserver, npcId, execution, evidence).accepted).toBe(false);
    expect(
      runtimeCompleteNpcWork(state, npcId, execution, { ...evidence, completed: false }).state,
    ).toBe(state);
    const paid = runtimeCompleteNpcWork(state, npcId, execution, evidence);
    expect(paid.accepted).toBe(true);
    expect(paid.state.agents[0]!.budget.cash).toBe(worker.budget.cash + 3500);
    expect(runtimeCompleteNpcWork(state, npcId, execution, { ...evidence, pay: 3501 }).accepted).toBe(false);
    expect(runtimeCompleteNpcWork(state, npcId, execution, {
      ...evidence, workplaceLocationId: "different-location",
    }).accepted).toBe(false);
    expect(runtimeCompleteNpcWork(state, npcId, execution, {
      ...evidence, workplacePlaceSlug: "different-place",
    }).accepted).toBe(false);
    expect(
      runtimeCompleteNpcWork(
        { ...paid.state, time: advanceGameTime(state.time, 5) },
        npcId,
        execution,
        { ...evidence, completedMinute: 485 },
      ).accepted,
    ).toBe(false);

    // Runtime-only receipt arrays reset on recreation; the persisted budget high-water
    // mark must still reject a replay of the same completed shift.
    const restoredAgent = {
      ...agent,
      budget: paid.state.agents[0]!.budget,
      completedEconomyIds: [],
    };
    const restored = { ...state, agents: [restoredAgent] };
    expect(runtimeCompleteNpcWork(restored, npcId, execution, evidence).accepted).toBe(false);
  });
  it("records a verified non-food shop purchase in NPC inventory and reserves finite stock", () => {
    const now = (state.time.day - 1) * 1440 + state.time.hour * 60 + state.time.minute;
    const shopExecution: PopulationVenueExecution = {
      ...execution,
      activity: "shop",
      startedAt: now,
      decisionMinute: now,
      assignment: { ...execution.assignment, fixtureId: "household-0" },
    };
    const shoppingAgent = {
      ...agent,
      effectiveDecision: { ...decision, activity: "shop" as const, place: "market" as const, startedAt: now },
      venueExecution: shopExecution,
    };
    const shopping = { ...state, agents: [shoppingAgent] };
    const row: PopulationFoodCatalogueRow = {
      id: "household-offer",
      is_available: true,
      buy_price: 100,
      minimum_quantity: 1,
      stock: 1,
      item: {
        id: "item-bucket", slug: "household-bucket", name: "Household Bucket",
        category: "household", icon: "bucket", usable: false, effects: null,
        buy_price: 100, max_stack: 10, stackable: true,
      },
      shop: {
        id: "household-shop", slug: "oja-oba-market", location_id: "location-1",
        is_open: true, opening_hour: 0, closing_hour: 23,
      },
    };
    const evidence = {
      locationId: "location-1", shopSlug: "oja-oba-market", fixtureId: "household-0",
      fixtureKind: "counter", venueKind: "ojaObaMarket", sceneSlug: "oja-oba",
      minute: now, position: shopExecution.assignment.target, stationAvailable: true,
    };
    const bought = runtimeNpcCataloguePurchase(
      shopping, npcId, shopExecution, row, "household-purchase-1", evidence,
    );
    expect(bought.accepted).toBe(true);
    expect(bought.state.agents[0]!.ownedItems).toEqual([{
      itemId: "item-bucket", name: "Household Bucket", quantity: 1, maxStack: 10, stackable: true,
    }]);
    expect(bought.state.npcShopStockPurchases).toEqual([{ offerId: "household-offer", quantity: 1 }]);
    expect(bought.state.agents[0]!.budget.cash).toBe(agent.budget.cash - 100);
    expect(runtimeNpcCataloguePurchase(
      bought.state, npcId, shopExecution, row, "household-purchase-1", evidence,
    ).accepted).toBe(false);
  });

  it("accepts a catalogue-backed non-food purchase in an explicitly mounted retail venue", () => {
    const now = (state.time.day - 1) * 1440 + state.time.hour * 60 + state.time.minute;
    const retailScene = {
      kind: "venue" as const, districtId: "ogo-oluwa",
      locationSlug: "electronics-depot", landmarkId: "electronics-depot",
    };
    const retailExecution: PopulationVenueExecution = {
      ...execution,
      scene: retailScene,
      activity: "shop",
      startedAt: now,
      decisionMinute: now,
      assignment: {
        ...execution.assignment,
        fixtureId: "electronics-shelf-1",
        task: { label: "Browse goods", motion: "Interact", fixtureKinds: ["shelf"] },
      },
    };
    const retailAgent = {
      ...agent,
      location: { endpoint: { destination: retailScene, accessCell: [0, 0] as const }, journey: null },
      destination: retailScene,
      effectiveDecision: { ...decision, activity: "shop" as const, place: "market" as const, startedAt: now },
      venueExecution: retailExecution,
    };
    const retailState = { ...state, agents: [retailAgent] };
    const row: PopulationFoodCatalogueRow = {
      id: "electronics-offer", is_available: true, buy_price: 250,
      minimum_quantity: 1, stock: 3,
      item: {
        id: "usb-cable", slug: "usb-cable", name: "USB Cable",
        category: "electronics", icon: "cable", usable: false, effects: null,
        buy_price: 250, max_stack: 10, stackable: true,
      },
      shop: {
        id: "electronics-shop", slug: "electronics-depot-shop", location_id: "electronics-location",
        is_open: true, opening_hour: 0, closing_hour: 23,
      },
    };
    const evidence = {
      locationId: "electronics-location", shopSlug: "electronics-depot-shop",
      fixtureId: "electronics-shelf-1", fixtureKind: "shelf",
      venueKind: "retail" as const, sceneSlug: "electronics-depot",
      minute: now, position: retailExecution.assignment.target, stationAvailable: true,
    };
    const bought = runtimeNpcCataloguePurchase(
      retailState, npcId, retailExecution, row, "electronics-purchase-1", evidence,
    );
    expect(bought.accepted).toBe(true);
    expect(bought.state.agents[0]!.ownedItems?.[0]).toMatchObject({
      itemId: "usb-cable", quantity: 1, name: "USB Cable",
    });
    expect(bought.state.agents[0]!.budget.cash).toBe(agent.budget.cash - 250);
    expect(runtimeNpcCataloguePurchase(
      retailState, npcId, retailExecution, row, "wrong-scene",
      { ...evidence, sceneSlug: "another-store" },
    ).accepted).toBe(false);
    expect(runtimeNpcCataloguePurchase(
      retailState, npcId, retailExecution, row, "wrong-fixture-kind",
      { ...evidence, fixtureKind: "planter" },
    ).accepted).toBe(false);
  });

  it("reserves the last catalogue unit across different NPC shoppers", () => {
    const now = (state.time.day - 1) * 1440 + state.time.hour * 60 + state.time.minute;
    const second = base.agents.find((candidate) => candidate.identity.source === "generated" &&
      candidate.identity.id !== npcId)!;
    const makeExecution = (id: string): PopulationVenueExecution => ({
      ...execution,
      activity: "shop",
      startedAt: now,
      decisionMinute: now,
      assignment: { ...execution.assignment, npcId: id, fixtureId: "household-0" },
    });
    const firstExecution = makeExecution(npcId);
    const secondExecution = makeExecution(second.identity.id);
    const makeAgent = (source: typeof agent, executionForNpc: PopulationVenueExecution) => ({
      ...source,
      location: { endpoint: { destination: scene, accessCell: [0, 0] as const }, journey: null },
      destination: scene,
      effectiveDecision: { ...decision, activity: "shop" as const, place: "market" as const, startedAt: now },
      venueExecution: executionForNpc,
    });
    const shared = {
      ...base,
      agents: [
        makeAgent(agent, firstExecution),
        makeAgent(second, secondExecution),
      ],
    };
    const row: PopulationFoodCatalogueRow = {
      id: "single-stock-offer", is_available: true, buy_price: 100,
      minimum_quantity: 1, stock: 1,
      item: {
        id: "single-stock-item", slug: "household-item", name: "Household Item",
        category: "household", icon: "box", usable: false, effects: null,
        buy_price: 100, max_stack: 5, stackable: true,
      },
      shop: {
        id: "market-shop", slug: "oja-oba-market", location_id: "location-1",
        is_open: true, opening_hour: 0, closing_hour: 23,
      },
    };
    const evidence = {
      locationId: "location-1", shopSlug: "oja-oba-market", fixtureId: "household-0",
      fixtureKind: "counter", venueKind: "ojaObaMarket", sceneSlug: "oja-oba",
      minute: now, position: firstExecution.assignment.target, stationAvailable: true,
    };
    const firstPurchase = runtimeNpcCataloguePurchase(
      shared, npcId, firstExecution, row, "first-npc-purchase", evidence,
    );
    expect(firstPurchase.accepted).toBe(true);
    const secondPurchase = runtimeNpcCataloguePurchase(
      firstPurchase.state, second.identity.id, secondExecution, row, "second-npc-purchase", evidence,
    );
    expect(secondPurchase.accepted).toBe(false);
    expect(secondPurchase.state).toBe(firstPurchase.state);
  });

  it("rejects non-food purchases without confirmed fixture access or sufficient stock", () => {
    const now = (state.time.day - 1) * 1440 + state.time.hour * 60 + state.time.minute;
    const shopExecution: PopulationVenueExecution = {
      ...execution, activity: "shop", startedAt: now, decisionMinute: now,
      assignment: { ...execution.assignment, fixtureId: "household-0" },
    };
    const shopping = { ...state, agents: [{
      ...agent,
      effectiveDecision: { ...decision, activity: "shop" as const, place: "market" as const, startedAt: now },
      venueExecution: shopExecution,
    }] };
    const row: PopulationFoodCatalogueRow = {
      id: "out-of-stock", is_available: true, buy_price: 100, minimum_quantity: 1, stock: 0,
      item: {
        id: "item-chair", slug: "household-chair", name: "Chair", category: "household",
        icon: "chair", usable: false, effects: null, buy_price: 100, max_stack: 1, stackable: false,
      },
      shop: {
        id: "household-shop", slug: "oja-oba-market", location_id: "location-1",
        is_open: true, opening_hour: 0, closing_hour: 23,
      },
    };
    const evidence = {
      locationId: "location-1", shopSlug: "oja-oba-market", fixtureId: "household-0",
      fixtureKind: "counter", venueKind: "ojaObaMarket", sceneSlug: "oja-oba",
      minute: now, position: shopExecution.assignment.target, stationAvailable: true,
    };
    expect(runtimeNpcCataloguePurchase(
      shopping, npcId, shopExecution, row, "out-of-stock-purchase", evidence,
    ).accepted).toBe(false);
    expect(runtimeNpcCataloguePurchase(
      shopping, npcId, shopExecution, row, "wrong-fixture", { ...evidence, position: [9, 9] as const },
    ).accepted).toBe(false);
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
});
