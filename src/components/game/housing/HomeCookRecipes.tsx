import { useQuery } from "@tanstack/react-query";
import { Clock3 } from "lucide-react";
import { fetchFoodRecipes, fetchKitchenStock } from "@/lib/game";
import { planCooking } from "@/lib/food-recipe-engine";
import { MEALS } from "@/lib/cooking-menu";
import { ACTION_CATALOG } from "@/lib/life-simulation";
import { homeTaskSeconds } from "@/lib/home-furniture-actions";
import { ActionEffects } from "./action-card-parts";
import { actionCostLabel, effectsOf } from "./action-card-data";

/** The cooker's only action: a grid of recipe cards, each with its own missing ingredients. */
export function HomeCookRecipes({
  disabledReason,
  pending,
  onCook,
}: {
  disabledReason: string | null;
  pending: boolean;
  onCook: (meal: string) => void;
}) {
  const recipes = useQuery({ queryKey: ["food-recipes"], queryFn: fetchFoodRecipes });
  const kitchen = useQuery({ queryKey: ["food-kitchen"], queryFn: fetchKitchenStock });
  const cook = ACTION_CATALOG.cook;
  // Every dish feeds hunger, so the hunger pill is shown on each recipe; the cook adds its own gains.
  const effects = [{ stat: "hunger", label: "Hunger" }, ...effectsOf(cook.needs)];
  const loadError = recipes.isError || kitchen.isError;
  const loading = !loadError && (!recipes.data || !kitchen.data);

  if (loadError) {
    return (
      <div role="alert">
        <p className="home-task-notice">Your kitchen could not be checked.</p>
        <button
          type="button"
          onClick={() => {
            void recipes.refetch();
            void kitchen.refetch();
          }}
        >
          Retry kitchen
        </button>
      </div>
    );
  }
  if (loading) return <p role="status">Checking your kitchen…</p>;

  return (
    <div className="home-action-grid" role="list" aria-label="Recipes">
      {MEALS.map((meal) => {
        const recipe = recipes.data?.find((item) => item.meal_slug === meal.id);
        const plan = recipe ? planCooking(recipe.lines, kitchen.data ?? {}, 1) : null;
        const missing =
          plan && !plan.ok
            ? plan.missing
                .map(
                  (item) => `${item.ingredient.replaceAll("-", " ")} (${item.have}/${item.needed})`,
                )
                .join(", ")
            : null;
        const blocked = !recipe || !!missing || !!disabledReason || pending;
        return (
          <button
            key={meal.id}
            type="button"
            role="listitem"
            className="home-action-card"
            disabled={blocked}
            aria-label={missing ? `${meal.name}. Missing ${missing}` : `Cook ${meal.name}`}
            onClick={() => onCook(meal.id)}
          >
            <span className="home-action-top">
              <span className="home-action-icon home-action-icon-emoji" aria-hidden="true">
                {meal.symbol}
              </span>
              <span className="home-action-time">
                <Clock3 size={12} aria-hidden="true" />
                {homeTaskSeconds("cook")}s
              </span>
            </span>
            <span className="home-action-price">{actionCostLabel(cook.cost)}</span>
            <span className="home-action-name">{meal.name}</span>
            <ActionEffects effects={effects} />
            {missing && (
              <span className="home-action-missing" role="status">
                Missing: {missing}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
