import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { populationFoodOffers, type PopulationFoodCatalogueRow, type PopulationFoodShopAccess } from "@/game/npc-population-food-catalogue";
import { runtimeNpcFoodPurchase } from "@/game/npc-population-commands";

const base = createPopulationRuntime("player", INITIAL_GAME_TIME);
const npc = base.agents.find((item) => item.identity.source === "generated")!;
const scene = { kind: "venue", districtId: "riverside", locationSlug: "food-court", landmarkId: "food-court" } as const;
const access: PopulationFoodShopAccess = {
  facility: { id: "food-court", label: "Test food court", destination: scene, zoneId: null,
    purposes: ["dine", "ready-to-eat", "groceries"], requiresCatalogue: true },
  locationId: "location", shopIds: ["shop"],
};
const agent = { ...npc, destination: scene,
  location: { endpoint: { destination: scene, accessCell: [0, 0] as const }, journey: null },
  effectiveDecision: { activity: "eat", place: "home", reason: "schedule", startedAt: 480 } as const,
};
const state = { ...base, agents: [agent] };
const row: PopulationFoodCatalogueRow = {
  id: "offer", is_available: true, buy_price: 100, stock: 10, minimum_quantity: 2,
  item: { id: "meal", slug: "meal", name: "Meal", category: "food", icon: "", usable: true,
    effects: { stat_changes: { hunger: -35 }, time_minutes: 3 }, buy_price: 200, max_stack: 4, stackable: true },
  shop: { id: "shop", slug: "shop", location_id: "location", is_open: true, opening_hour: 0, closing_hour: 0 },
};
const evidence = { facilityId: "food-court", minute: 480, arrived: true, stationAvailable: true };

describe("NPC food catalogue and inventory", () => {
  it("checks opening hours, stock, location and preparation before selecting offers", () => {
    expect(populationFoodOffers(agent, access, [row], "dine", 8)[0]?.total).toBe(200);
    expect(populationFoodOffers(agent, access, [{...row, stock: 1}], "dine", 8)).toEqual([]);
    expect(populationFoodOffers(agent, access, [{...row, shop: {...row.shop!, is_open: false}}], "dine", 8)).toEqual([]);
    expect(populationFoodOffers(agent, access, [{...row, shop: {...row.shop!, location_id: "other"}}], "dine", 8)).toEqual([]);
    const raw = {...row, item: {...row.item!, usable: false}};
    expect(populationFoodOffers(agent, access, [raw], "dine", 8)).toEqual([]);
    expect(populationFoodOffers(agent, access, [raw], "groceries", 8)[0]?.preparation).toBe("ingredient");
  });

  it("allows food purchase for an NPC physically owned by the verified Buka zone", () => {
    const bukaScene = { kind: "district", districtId: "olaiya", locationSlug: null, landmarkId: null } as const;
    const bukaAccess: PopulationFoodShopAccess = {
      facility: { id: "olaiya-buka", label: "Buka", destination: bukaScene, zoneId: "zone-buka-stall",
        purposes: ["dine", "ready-to-eat"], requiresCatalogue: true },
      locationId: "location", shopIds: ["shop"],
    };
    const resident = {
      ...npc,
      destination: bukaScene,
      location: undefined,
      bukaVisit: { area: "hall" as const, position: [0, 0] as const, decisionMinute: 480 },
      effectiveDecision: { activity: "eat", place: "home", reason: "schedule", startedAt: 480 } as const,
    };
    const residentState = { ...base, agents: [resident] };
    const bought = runtimeNpcFoodPurchase(residentState, npc.identity.id, bukaAccess, [row], "dine", "buka-meal", {
      facilityId: "olaiya-buka", minute: 480, arrived: true, stationAvailable: true,
    });
    expect(bought.accepted).toBe(true);
    expect(bought.state.agents[0]?.foodInventory?.[0]?.quantity).toBe(2);
    expect(bought.state.agents[0]?.needs).toBe(npc.needs);
  });

  it("atomically debits NPC cash and stores food without changing hunger or player state", () => {
    const buy = (current: typeof state | ReturnType<typeof runtimeNpcFoodPurchase>["state"], id: string) =>
      runtimeNpcFoodPurchase(current, npc.identity.id, access, [row], "dine", id, evidence);
    expect(runtimeNpcFoodPurchase(state, npc.identity.id, access, [row], "dine", "bad", {...evidence, arrived: false}).state).toBe(state);
    const first = buy(state, "first");
    expect(first.accepted).toBe(true);
    expect(first.state.agents[0]?.budget.cash).toBe(npc.budget.cash - 200);
    expect(first.state.agents[0]?.foodInventory?.[0]?.quantity).toBe(2);
    expect(first.state.agents[0]?.needs).toBe(npc.needs);
    expect(buy(first.state, "first").state).toBe(first.state);
    const second = buy(first.state, "second");
    expect(second.state.agents[0]?.foodInventory?.[0]?.quantity).toBe(4);
    expect(buy(second.state, "third").state).toBe(second.state);
  });
  it("prevents multiple NPCs from consuming the same finite catalogue stock", () => {
    const second = base.agents.find((item) => item.identity.source === "generated" && item.identity.id !== npc.identity.id)!;
    const secondAgent = {
      ...second,
      destination: scene,
      location: { endpoint: { destination: scene, accessCell: [0, 0] as const }, journey: null },
      effectiveDecision: { activity: "eat", place: "home", reason: "schedule", startedAt: 480 } as const,
    };
    const shared = { ...state, agents: [agent, secondAgent] };
    const limited = { ...row, stock: 2 };
    const firstPurchase = runtimeNpcFoodPurchase(shared, npc.identity.id, access, [limited], "dine", "finite-first", evidence);
    expect(firstPurchase.accepted).toBe(true);
    const secondPurchase = runtimeNpcFoodPurchase(firstPurchase.state, second.identity.id, access, [limited], "dine", "finite-second", evidence);
    expect(secondPurchase.accepted).toBe(false);
    expect(secondPurchase.state).toBe(firstPurchase.state);
    expect(firstPurchase.state.npcShopStockPurchases).toEqual([{ offerId: "offer", quantity: 2 }]);
  });

  it("rejects purchases from authored identities and stale Buka visits", () => {
    const bukaScene = { kind: "district", districtId: "olaiya", locationSlug: null, landmarkId: null } as const;
    const bukaAccess: PopulationFoodShopAccess = {
      facility: { id: "olaiya-buka", label: "Buka", destination: bukaScene, zoneId: "zone-buka-stall",
        purposes: ["dine", "ready-to-eat"], requiresCatalogue: true },
      locationId: "location", shopIds: ["shop"],
    };
    const resident = {
      ...npc,
      destination: bukaScene,
      location: undefined,
      bukaVisit: { area: "hall" as const, position: [0, 0] as const, decisionMinute: 480 },
      effectiveDecision: { activity: "eat", place: "home", reason: "schedule", startedAt: 480 } as const,
    };
    const authored = { ...resident, identity: { ...resident.identity, source: "social" as const } };
    const authoredState = { ...base, agents: [authored] };
    const authoredPurchase = runtimeNpcFoodPurchase(authoredState, npc.identity.id, bukaAccess, [row], "dine", "authored-buka", {
      facilityId: "olaiya-buka", minute: 480, arrived: true, stationAvailable: true,
    });
    expect(authoredPurchase.accepted).toBe(false);
    expect(authoredPurchase.state).toBe(authoredState);

    const stale = { ...resident, bukaVisit: { ...resident.bukaVisit, decisionMinute: 479 } };
    const staleState = { ...base, agents: [stale] };
    const stalePurchase = runtimeNpcFoodPurchase(staleState, npc.identity.id, bukaAccess, [row], "dine", "stale-buka", {
      facilityId: "olaiya-buka", minute: 480, arrived: true, stationAvailable: true,
    });
    expect(stalePurchase.accepted).toBe(false);
    expect(stalePurchase.state).toBe(staleState);
  });

  it("requires the Fuel & Go checkout visit before accepting a takeaway purchase", () => {
    const fuelScene = { kind: "venue", districtId: "olaiya", locationSlug: "fuel-and-go", landmarkId: "fuel-and-go" } as const;
    const fuelAccess: PopulationFoodShopAccess = {
      facility: { id: "fuel-and-go", label: "Fuel & Go", destination: fuelScene, zoneId: null,
        purposes: ["ready-to-eat"], requiresCatalogue: true },
      locationId: "location", shopIds: ["shop"],
    };
    const fuelAgent = {
      ...agent,
      destination: fuelScene,
      location: { endpoint: { destination: fuelScene, accessCell: [0, 0] as const }, journey: null },
    };
    const fuelState = { ...base, agents: [fuelAgent] };
    const rejected = runtimeNpcFoodPurchase(fuelState, npc.identity.id, fuelAccess, [row], "ready-to-eat", "fuel-without-checkout", {
      facilityId: "fuel-and-go", minute: 480, arrived: true, stationAvailable: true,
    });
    expect(rejected.accepted).toBe(false);
    expect(rejected.state).toBe(fuelState);
  });

});
