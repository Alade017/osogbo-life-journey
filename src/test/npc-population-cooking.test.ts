import { describe, expect, it } from "vitest";
import { preparePopulationRecipe, runtimeCookNpcMeal, POPULATION_COOK_DURATION, type PopulationRecipe, type PopulationCookingCompletion } from "@/game/npc-population-cooking";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import type { PopulationFoodStock } from "@/game/npc-population-food-catalogue";

// Synthetic fixture, not a production recipe or an invented game catalogue entry.
const recipe: PopulationRecipe = { mealId: "jollof", ingredients: [{ itemIds: ["raw"], quantity: 2 }],
  outputQuantity: 1, output: { id: "meal", slug: "meal", name: "Test meal", category: "food", icon: "",
    usable: true, effects: { stat_changes: { hunger: -35 }, time_minutes: 3 }, buy_price: 1, max_stack: 4, stackable: true } };
const stock: readonly PopulationFoodStock[] = [{ itemId: "raw", name: "Raw ingredient", quantity: 3, preparation: "ingredient" }];
describe("NPC cooking inventory transaction", () => {
  it("uses exact ingredient quantities and stores a prepared meal without consuming it", () => {
    expect(preparePopulationRecipe(stock, recipe)).toEqual([
      { ...stock[0], quantity: 1 },
      { itemId: "meal", name: "Test meal", quantity: 1, preparation: "consumable", mealEffect: { hungerRestore: 35, durationMinutes: 3 } },
    ]);
    expect(stock[0]?.quantity).toBe(3);
  });
  it("rejects missing, duplicate-overdrawn or invalid ingredients and output overflow", () => {
    expect(preparePopulationRecipe([], recipe)).toBeNull();
    expect(preparePopulationRecipe(stock, { ...recipe, ingredients: [...recipe.ingredients, ...recipe.ingredients] })).toBeNull();
    expect(preparePopulationRecipe(stock, { ...recipe, outputQuantity: 5 })).toBeNull();
    expect(preparePopulationRecipe(stock, { ...recipe, output: { ...recipe.output, effects: {} } })).toBeNull();
  });

  it("skips unavailable optional ingredients and uses the configured fish substitute", () => {
    const optionalRecipe = {
      ...recipe,
      ingredients: [
        { itemIds: ["raw"], quantity: 2 },
        { itemIds: ["optional"], quantity: 1, optional: true },
      ],
    };
    expect(preparePopulationRecipe(stock, optionalRecipe)?.[0]?.quantity).toBe(1);

    const fishRecipe = {
      ...recipe,
      ingredients: [{ itemIds: ["fish-id", "fresh-catfish-id"], quantity: 1 }],
    };
    const fishStock: readonly PopulationFoodStock[] = [
      { itemId: "fresh-catfish-id", name: "Fresh catfish", quantity: 1, preparation: "ingredient" },
    ];
    expect(preparePopulationRecipe(fishStock, fishRecipe)?.some(item => item.itemId === "fresh-catfish-id")).toBe(false);
    expect(preparePopulationRecipe(fishStock, fishRecipe)?.some(item => item.itemId === "meal")).toBe(true);
  });
  it("requires verified kitchen access, elapsed duration and a single completion", () => {
    const base = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const npc = base.agents[0]!;
    const scene = { kind: "district", districtId: npc.identity.homeDistrictId ?? "test", locationSlug: null, landmarkId: null } as const;
    const now = (base.time.day - 1)*1440 + base.time.hour*60 + base.time.minute;
    const started = now - POPULATION_COOK_DURATION;
    const agent = { ...npc, destination: scene, location: { endpoint: { destination: scene, accessCell: [0,0] as const }, journey: null },
      effectiveDecision: { activity: "prepare", place: "home", reason: "schedule", startedAt: started } as const, foodInventory: stock };
    const state = { ...base, agents: [agent] };
    const evidence: PopulationCookingCompletion = { scene, stationId: "test-stove", furnitureType: "stove", authorizedKitchen: true,
      stationAvailable: true, completed: true, decisionMinute: started, startedMinute: started, completedMinute: now, verifiedMinutes: POPULATION_COOK_DURATION };
    expect(runtimeCookNpcMeal(state,npc.identity.id,recipe,{...evidence,authorizedKitchen:false}).state).toBe(state);
    expect(runtimeCookNpcMeal(state,npc.identity.id,recipe,{...evidence,verifiedMinutes:1}).state).toBe(state);
    const result = runtimeCookNpcMeal(state,npc.identity.id,recipe,evidence);
    expect(result.accepted).toBe(true);
    expect(result.state.agents[0]?.needs).toBe(agent.needs);
    expect(result.state.agents[0]?.budget).toBe(agent.budget);
    expect(runtimeCookNpcMeal(result.state,npc.identity.id,recipe,evidence).state).toBe(result.state);
  });
});
