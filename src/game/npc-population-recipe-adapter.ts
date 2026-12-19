import { MEALS } from "@/lib/cooking-menu";
import { INGREDIENT_SUBSTITUTES } from "@/lib/food-recipe-engine";
import { isDiningItem } from "@/lib/food-venue";
import type { PopulationFoodItem } from "./npc-population-food-catalogue";
import type { PopulationFoodRecipeRow } from "./npc-population-food-data";
import type { PopulationRecipe } from "./npc-population-cooking";

const normalizeName = (value: string) =>
  value.normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "").trim().toLocaleLowerCase();

const isValidRecipeLine = (
  line: unknown,
): line is PopulationFoodRecipeRow["lines"][number] =>
  typeof line === "object" &&
  line !== null &&
  !Array.isArray(line) &&
  typeof (line as Record<string, unknown>).ingredient === "string" &&
  ((line as Record<string, unknown>).ingredient as string).trim().length > 0 &&
  Number.isSafeInteger((line as Record<string, unknown>).quantity) &&
  ((line as Record<string, unknown>).quantity as number) > 0 &&
  ((line as Record<string, unknown>).optional === undefined ||
    typeof (line as Record<string, unknown>).optional === "boolean");

/**
 * Resolve DB meal slugs through the authoritative inventory item name and the
 * existing presentation menu. Ingredient IDs are looked up by their DB slugs.
 * A recipe with an unresolved required ingredient is excluded, never guessed.
 */
export function populationRecipesFromData(
  rows: readonly PopulationFoodRecipeRow[],
  items: readonly PopulationFoodItem[],
): readonly PopulationRecipe[] {
  const itemsBySlug = new Map(items.map((item) => [item.slug, item]));
  const mealsByName = new Map(MEALS.map((meal) => [normalizeName(meal.name), meal]));
  const recipes: PopulationRecipe[] = [];

  for (const row of rows) {
    if (
      !row ||
      typeof row.meal_slug !== "string" ||
      !Number.isSafeInteger(row.servings) ||
      row.servings < 1 ||
      !Array.isArray(row.lines) ||
      row.lines.length === 0
    ) continue;

    const output = itemsBySlug.get(row.meal_slug);
    const meal = output ? mealsByName.get(normalizeName(output.name)) : undefined;
    if (!output || !meal || !output.usable || !isDiningItem(output)) continue;

    const ingredients: PopulationRecipe["ingredients"][number][] = [];
    let invalidRequiredLine = false;
    for (const line of row.lines) {
      if (!isValidRecipeLine(line)) {
        if (!line?.optional) invalidRequiredLine = true;
        continue;
      }
      const primary = itemsBySlug.get(line.ingredient);
      const validPrimary = primary && isDiningItem(primary) ? primary : undefined;
      const substituteIds = (INGREDIENT_SUBSTITUTES[line.ingredient] ?? [])
        .map((slug) => itemsBySlug.get(slug))
        .filter((item): item is PopulationFoodItem => Boolean(item && isDiningItem(item)))
        .map((item) => item.id)
        .filter((id): id is string => typeof id === "string" && id.length > 0);
      if (!validPrimary && substituteIds.length === 0) {
        if (!line.optional) invalidRequiredLine = true;
        continue;
      }
      ingredients.push({
        itemIds: [...new Set([...(validPrimary ? [validPrimary.id] : []), ...substituteIds])],
        quantity: line.quantity,
        ...(line.optional ? { optional: true } : {}),
      });
    }
    if (invalidRequiredLine || ingredients.length === 0) continue;
    recipes.push({
      mealId: meal.id,
      ingredients,
      output,
      outputQuantity: row.servings,
    });
  }
  return recipes;
}
