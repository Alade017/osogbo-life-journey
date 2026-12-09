import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { populationFoodOffers, type PopulationFoodCatalogueRow, type PopulationFoodShopAccess } from "@/game/npc-population-food-catalogue";
import { runtimeNpcFoodPurchase } from "@/game/npc-population-commands";

const base = createPopulationRuntime("player", INITIAL_GAME_TIME);
const npc = base.agents[0]!;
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
});
