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
/** Explicit recipe data, supplied by a verified recipe registry. The presentation
 * menu is not a source of ingredient quantities or nutritional effects.
 */
export type PopulationRecipe = Readonly<{
  mealId: MealId;
  ingredients: readonly Readonly<{ itemId: string; quantity: number }>[];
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
  const required = new Map<string, number>();
  for (const ingredient of recipe.ingredients) {
    if (!ingredient.itemId || ingredient.itemId === output.id ||
        !Number.isSafeInteger(ingredient.quantity) || ingredient.quantity < 1) return null;
    const quantity = (required.get(ingredient.itemId) ?? 0) + ingredient.quantity;
    if (!Number.isSafeInteger(quantity)) return null;
    required.set(ingredient.itemId, quantity);
  }
  // The inventory contract has exactly one stack per item. Reject corrupted
  // inventory rather than double-counting it or silently discarding units.
  if (new Set(inventory.map(item => item.itemId)).size !== inventory.length ||
      inventory.some(item => !Number.isSafeInteger(item.quantity) || item.quantity < 1)) return null;
  for (const [id, quantity] of required) {
    const owned = inventory.find(item => item.itemId === id);
    if (!owned || owned.preparation !== "ingredient" || owned.quantity < quantity) return null;
  }
  const existing = inventory.find(item => item.itemId === output.id);
  if (existing && existing.preparation !== "consumable") return null;
  const quantity = (existing?.quantity ?? 0) + recipe.outputQuantity;
  if (!Number.isSafeInteger(quantity) || quantity > (output.stackable ? output.max_stack : 1)) return null;
  const remaining = inventory.flatMap(item => {
    if (item.itemId === output.id) return [];
    const left = item.quantity - (required.get(item.itemId) ?? 0);
    return left > 0 ? [{ ...item, quantity: left }] : [];
  });
  return [...remaining, { itemId: output.id, name: output.name, quantity,
    preparation: "consumable", mealEffect: effect }];
}

export type PopulationCookingCompletion = Readonly<{
  scene: PopulationDestination;
  stationId: string;
  furnitureType: string;
  /** Must come from a real NPC-owned or explicitly authorized kitchen adapter. */
  authorizedKitchen: boolean;
  stationAvailable: boolean;
  completed: boolean;
  decisionMinute: number;
  startedMinute: number;
  completedMinute: number;
  verifiedMinutes: number;
}>;

/** Atomic local conversion. No player kitchen ownership or food recipes are
 * inferred from a district destination. No reward for merely playing Cook.
 */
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
  const inventory = preparePopulationRecipe(agent.foodInventory ?? [], recipe);
  if (!inventory) return reject("Recipe ingredients or output are invalid.");
  return { accepted: true, message: "NPC meal prepared.", state: {
    ...state, agents: state.agents.map(item => item !== agent ? item : {
      ...agent, foodInventory: inventory, completedCookingIds: [...(agent.completedCookingIds ?? []), id],
    }),
  } };
}
