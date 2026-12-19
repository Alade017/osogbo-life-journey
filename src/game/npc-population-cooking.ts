import { ACTION_CATALOG } from "@/lib/life-simulation";
import { MEALS } from "@/lib/cooking-menu";
import { isDiningItem } from "@/lib/food-venue";
import { populationMealEffect } from "./npc-population-meal-effects";
import type { PopulationFoodCatalogueRow, PopulationFoodStock } from "./npc-population-food-catalogue";
import type { PopulationRuntime } from "./npc-population-runtime";
import type { PopulationCommandResult } from "./npc-population-commands";
import type { PopulationDestination } from "./npc-population-movement";
import { samePopulationScene } from "./npc-population-scene";

type MealId = (typeof MEALS)[number]["id"];
/** Recipe quantities and ingredient IDs are supplied by the database adapter. */
export type PopulationRecipe = Readonly<{
  mealId: MealId;
  ingredients: readonly Readonly<{
    /** Ordered item IDs: primary ingredient first, then valid catalogue substitutes. */
    itemIds: readonly string[];
    quantity: number;
    optional?: boolean;
  }>[];
  output: NonNullable<PopulationFoodCatalogueRow["item"]>;
  outputQuantity: number;
}>;

export const POPULATION_COOK_DURATION = ACTION_CATALOG.cook.durationMinutes;
export const POPULATION_COOK_FURNITURE = ACTION_CATALOG.cook.requiredFurniture;

export function preparePopulationRecipe(
  inventory: readonly PopulationFoodStock[], recipe: PopulationRecipe,
): readonly PopulationFoodStock[] | null {
  const output = recipe.output;
  const effect = populationMealEffect(output.effects);
  if (!MEALS.some(meal => meal.id === recipe.mealId) || !recipe.ingredients.length ||
      !output.id || !output.usable || !isDiningItem(output) || !effect ||
      !Number.isSafeInteger(recipe.outputQuantity) || recipe.outputQuantity < 1 ||
      !Number.isSafeInteger(output.max_stack) || output.max_stack < 1) return null;

  // Reject duplicate stacks and corrupted quantities before planning any consumption.
  if (new Set(inventory.map(item => item.itemId)).size !== inventory.length ||
      inventory.some(item => !item.itemId || !Number.isSafeInteger(item.quantity) || item.quantity < 1))
    return null;

  const remaining = new Map(inventory.map(item => [item.itemId, item.quantity]));
  const required = new Map<string, number>();
  const ordered = [...recipe.ingredients].sort(
    (a, b) => Number(a.optional ?? false) - Number(b.optional ?? false),
  );

  for (const ingredient of ordered) {
    if (!ingredient.itemIds.length ||
        new Set(ingredient.itemIds).size !== ingredient.itemIds.length ||
        ingredient.itemIds.some(id => !id || id === output.id) ||
        !Number.isSafeInteger(ingredient.quantity) || ingredient.quantity < 1) return null;

    const sources = ingredient.itemIds.filter(id =>
      inventory.some(item => item.itemId === id && item.preparation === "ingredient"),
    );
    const available = sources.reduce((sum, id) => sum + (remaining.get(id) ?? 0), 0);
    if (available < ingredient.quantity) {
      if (ingredient.optional) continue;
      return null;
    }

    let left = ingredient.quantity;
    for (const id of sources) {
      if (left === 0) break;
      const take = Math.min(remaining.get(id) ?? 0, left);
      if (take <= 0) continue;
      remaining.set(id, (remaining.get(id) ?? 0) - take);
      required.set(id, (required.get(id) ?? 0) + take);
      left -= take;
    }
    if (left !== 0) return null;
  }

  const existing = inventory.find(item => item.itemId === output.id);
  if (existing && existing.preparation !== "consumable") return null;
  const outputCount = (existing?.quantity ?? 0) + recipe.outputQuantity;
  if (!Number.isSafeInteger(outputCount) ||
      outputCount > (output.stackable ? output.max_stack : 1)) return null;

  const remainingStock = inventory.flatMap(item => {
    if (item.itemId === output.id) return [];
    const quantity = remaining.get(item.itemId) ?? 0;
    return quantity > 0 ? [{ ...item, quantity }] : [];
  });
  return [...remainingStock, {
    itemId: output.id,
    name: output.name,
    quantity: outputCount,
    preparation: "consumable",
    mealEffect: effect,
  }];
}

export type PopulationCookingCompletion = Readonly<{
  scene: PopulationDestination;
  stationId: string;
  furnitureType: string;
  authorizedKitchen: boolean;
  stationAvailable: boolean;
  completed: boolean;
  decisionMinute: number;
  startedMinute: number;
  completedMinute: number;
  verifiedMinutes: number;
}>;

/** Atomic local conversion. Cooking adds a meal only; it never restores hunger. */
export function runtimeCookNpcMeal(
  state: PopulationRuntime, npcId: string, recipe: PopulationRecipe,
  evidence: PopulationCookingCompletion,
): PopulationCommandResult {
  const reject = (message: string): PopulationCommandResult => ({ state, accepted: false, message });
  const agent = state.agents.find(item => item.identity.id === npcId);
  const decision = agent?.effectiveDecision;
  const now = (state.time.day - 1) * 1440 + state.time.hour * 60 + state.time.minute;
  if (!agent || agent.identity.source !== "generated" || !agent.location || agent.location.journey ||
      !agent.destination || !samePopulationScene(agent.destination, evidence.scene) ||
      !samePopulationScene(agent.location.endpoint.destination, evidence.scene) ||
      !decision || !["prepare", "eat"].includes(decision.activity) ||
      decision.startedAt !== evidence.decisionMinute ||
      !evidence.stationId.trim() || evidence.furnitureType !== POPULATION_COOK_FURNITURE ||
      !evidence.authorizedKitchen || !evidence.stationAvailable || !evidence.completed ||
      !Number.isSafeInteger(evidence.startedMinute) || evidence.startedMinute < decision.startedAt ||
      evidence.startedMinute < 0 || evidence.completedMinute !== now ||
      !Number.isSafeInteger(evidence.verifiedMinutes) ||
      evidence.verifiedMinutes !== now - evidence.startedMinute ||
      evidence.verifiedMinutes < POPULATION_COOK_DURATION ||
      agent.reaction === "safety" || agent.reaction === "closure")
    return reject("Cooking completion not confirmed.");
  const id = JSON.stringify([npcId, "cook", decision.startedAt]);
  if (agent.completedCookingIds?.includes(id)) return reject("Cooking already completed.");
  const foodInventory = preparePopulationRecipe(agent.foodInventory ?? [], recipe);
  if (!foodInventory) return reject("Recipe ingredients or output are invalid.");
  return { accepted: true, message: "NPC meal prepared.", state: {
    ...state, agents: state.agents.map(item => item !== agent ? item : {
      ...agent, foodInventory, completedCookingIds: [...(agent.completedCookingIds ?? []), id],
    }),
  } };
}
