import { supabase } from "@/integrations/supabase/client";
import type { PopulationFoodItem } from "./npc-population-food-catalogue";

export type PopulationFoodRecipeRow = Readonly<{
  meal_slug: string;
  lines: readonly Readonly<{
    ingredient: string;
    quantity: number;
    optional?: boolean;
  }>[];
  servings: number;
}>;

type QueryResult<T> = { data: T[] | null; error: { message: string } | null };
const foodDataClient = supabase as unknown as {
  from: (table: string) => {
    select: <T>(columns: string) => PromiseLike<QueryResult<T>>;
  };
};

function unwrap<T>(result: QueryResult<T>): T[] {
  if (result.error) throw new Error(result.error.message);
  return result.data ?? [];
}

/** Read-only adapter over the existing database catalogue; no NPC/player stock is queried. */
export async function fetchPopulationFoodData(): Promise<{
  recipes: PopulationFoodRecipeRow[];
  items: PopulationFoodItem[];
}> {
  const [recipesResult, itemsResult] = await Promise.all([
    foodDataClient.from("food_recipes").select<PopulationFoodRecipeRow>("meal_slug, lines, servings"),
    foodDataClient.from("inventory_items").select<PopulationFoodItem>(
      "id, slug, name, category, icon, usable, effects, buy_price, max_stack, stackable",
    ),
  ]);
  return {
    recipes: unwrap(recipesResult),
    items: unwrap(itemsResult),
  };
}
