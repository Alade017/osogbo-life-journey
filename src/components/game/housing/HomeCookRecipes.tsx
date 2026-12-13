import { useQuery } from "@tanstack/react-query";
import { fetchFoodRecipes, fetchKitchenStock, formatNaira } from "@/lib/game";
import { planCooking } from "@/lib/food-recipe-engine";
import { MEALS } from "@/lib/cooking-menu";
import { ACTION_CATALOG, NEED_RULES, type NeedName } from "@/lib/life-simulation";
import { homeTaskSeconds } from "@/lib/home-furniture-actions";

/** The cooker's only action: a flat list of recipes, each with its own missing ingredients. */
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
  const costLabel = cook.cost > 0 ? formatNaira(cook.cost) : "Free";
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
    <div className="home-furniture-actions" role="list" aria-label="Recipes">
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
            disabled={blocked}
            aria-label={missing ? `${meal.name}. Missing ${missing}` : `Cook ${meal.name}`}
            onClick={() => onCook(meal.id)}
          >
            <span aria-hidden="true">{meal.symbol}</span>
            <span>
              <strong>{meal.name}</strong>
              <small>
                {homeTaskSeconds("cook")}s · {costLabel}
                {" · "}
                {Object.entries(cook.needs)
                  .filter(([, value]) => (value ?? 0) > 0)
                  .map(([need]) => `+${NEED_RULES[need as NeedName].label}`)
                  .join(" ")}
              </small>
              {missing && <small role="status">Missing: {missing}</small>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
