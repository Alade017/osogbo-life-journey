import { describe, expect, it } from "vitest";
import type { PopulationFoodItem } from "@/game/npc-population-food-catalogue";
import type { PopulationFoodRecipeRow } from "@/game/npc-population-food-data";
import { populationRecipesFromData } from "@/game/npc-population-recipe-adapter";

const item = (overrides: Partial<PopulationFoodItem>): PopulationFoodItem => ({
  id: "item-id",
  slug: "item-slug",
  name: "Item",
  category: "food",
  icon: "package",
  usable: false,
  effects: {},
  buy_price: 0,
  max_stack: 20,
  stackable: true,
  ...overrides,
});

describe("NPC database recipe adapter", () => {
  it("resolves meal IDs by the existing item and menu names, including differing slugs", () => {
    const meal = item({
      id: "meal-id",
      slug: "jollof_rice",
      name: "Jollof rice",
      usable: true,
      effects: { stat_changes: { hunger: -30 }, time_minutes: 5 },
    });
    const rice = item({ id: "rice-id", slug: "rice", name: "Rice" });
    const rows: readonly PopulationFoodRecipeRow[] = [{
      meal_slug: "jollof_rice",
      lines: [{ ingredient: "rice", quantity: 2 }],
      servings: 3,
    }];

    expect(populationRecipesFromData(rows, [meal, rice])).toEqual([{
      mealId: "jollof",
      ingredients: [{ itemIds: ["rice-id"], quantity: 2 }],
      output: meal,
      outputQuantity: 3,
    }]);
  });

  it("uses the configured substitute and skips missing optional ingredients", () => {
    const meal = item({
      id: "meal-id",
      slug: "efo-riro",
      name: "Efo riro",
      usable: true,
      effects: { stat_changes: { hunger: -40 }, time_minutes: 5 },
    });
    const catfish = item({ id: "catfish-id", slug: "fresh_catfish", name: "Fresh catfish" });
    const rows: readonly PopulationFoodRecipeRow[] = [{
      meal_slug: "efo-riro",
      lines: [
        { ingredient: "fish", quantity: 1 },
        { ingredient: "unlisted-optional-item", quantity: 1, optional: true },
      ],
      servings: 1,
    }];

    expect(populationRecipesFromData(rows, [meal, catfish])[0]?.ingredients).toEqual([{
      itemIds: ["catfish-id"],
      quantity: 1,
    }]);
  });

  it("excludes recipes whose required item or output cannot be resolved", () => {
    const meal = item({
      id: "meal-id",
      slug: "ewa-agoyin",
      name: "Ewa agoyin",
      usable: true,
      effects: { stat_changes: { hunger: -30 }, time_minutes: 5 },
    });
    const rows: readonly PopulationFoodRecipeRow[] = [{
      meal_slug: "ewa-agoyin",
      lines: [{ ingredient: "missing-beans", quantity: 1 }],
      servings: 1,
    }];
    expect(populationRecipesFromData(rows, [meal])).toEqual([]);
  });
});
