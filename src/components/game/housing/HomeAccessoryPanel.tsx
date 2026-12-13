import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Clock3, CookingPot, Sparkles, X } from "lucide-react";
import { homeFurnitureActions, homeTaskSeconds } from "@/lib/home-furniture-actions";
import { fetchFoodRecipes, fetchKitchenStock, formatNaira } from "@/lib/game";
import { planCooking } from "@/lib/food-recipe-engine";
import {
  ACTION_CATALOG,
  NEED_RULES,
  type LifeActionId,
  type NeedName,
} from "@/lib/life-simulation";
import type { HousePlacement } from "./HouseRoomScene";
import { DEFAULT_MEAL_ID, MEALS, MEAL_TIERS } from "@/lib/cooking-menu";
import "@/components/ui/bottom-sheet.css";

/** Icon for each home task card. */
const TASK_ICONS: Partial<Record<LifeActionId, string>> = {
  sleep: "🛏️",
  relax_sofa: "🛋️",
  cook: "🍳",
  shower: "🚿",
  toilet: "🚽",
  study_computer: "💻",
  watch_tv: "📺",
  tend_plant: "🪴",
};

function taskPriceLabel(cost: number) {
  return cost === 0
    ? "Free"
    : new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency: "NGN",
        maximumFractionDigits: 0,
      }).format(cost);
}

export function HomeAccessoryPanel({
  placement,
  disabledReason,
  pending,
  error,
  onClose,
  onUse,
}: {
  placement: HousePlacement;
  disabledReason: string | null;
  pending: boolean;
  error: string;
  onClose: () => void;
  onUse: (action: LifeActionId, meal?: string) => Promise<boolean>;
}) {
  const [meal, setMeal] = useState<string>(DEFAULT_MEAL_ID);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  const working = pending || submitting;
  const choices = homeFurnitureActions(placement.item_id);
  const [chosenAction, setChosenAction] = useState<LifeActionId | null>(null);
  const actionId = chosenAction ?? choices[0];
  const hasStove = choices.includes("cook");
  const recipes = useQuery({
    queryKey: ["food-recipes"],
    queryFn: fetchFoodRecipes,
    enabled: hasStove,
  });
  const kitchen = useQuery({
    queryKey: ["food-kitchen"],
    queryFn: fetchKitchenStock,
    enabled: hasStove,
  });
  if (!actionId) return null;
  const action = ACTION_CATALOG[actionId];
  const cooking = actionId === "cook";
  const recipe = recipes.data?.find((item) => item.meal_slug === meal);
  const cookPlan =
    cooking && recipe && kitchen.data ? planCooking(recipe.lines, kitchen.data, 1) : null;
  const cookBlock = !cooking
    ? null
    : recipes.isError || kitchen.isError
      ? "Your kitchen could not be checked. Try again shortly."
      : !recipe || !kitchen.data
        ? "Checking your kitchen…"
        : cookPlan && !cookPlan.ok
          ? `Missing: ${cookPlan.missing
              .map(
                (item) => `${item.ingredient.replaceAll("-", " ")} (${item.have}/${item.needed})`,
              )
              .join(", ")}`
          : null;
  const noticeText = error || disabledReason || cookBlock || "";
  const selected = MEALS.find((item) => item.id === meal)!;
  const actionLabel = cooking ? `Cook ${selected.name}` : action.name;
  const accessoryLabel = cooking
    ? "Your cooker"
    : actionId === "shower"
      ? "Shower"
      : actionId === "sleep"
        ? "Bed"
        : placement.item_id.replaceAll("-", " ");
  const runAccessory = async () => {
    if (inFlight.current || pending || disabledReason || cookBlock) return;
    inFlight.current = true;
    setSubmitting(true);
    setConfirmed(false);
    try {
      if (await (cooking ? onUse(actionId, meal) : onUse(actionId))) setConfirmed(true);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };
  return (
    <section
      className="home-accessory-panel app-bottom-sheet"
      role="region"
      aria-label={`${accessoryLabel} action`}
    >
      <header className="home-accessory-heading">
        <span className="home-accessory-icon">
          {cooking ? <CookingPot size={25} /> : <Sparkles size={25} />}
        </span>
        <div>
          <h2>{accessoryLabel}</h2>
          <p>{cooking ? "Choose a meal" : action.name}</p>
        </div>
        <button
          type="button"
          className="home-accessory-close"
          onClick={onClose}
          aria-label="Close accessory"
        >
          <X size={17} aria-hidden="true" />
        </button>
      </header>
      <div className="home-task-options" role="group" aria-label="Accessory tasks">
        {choices.map((id) => {
          const option = ACTION_CATALOG[id];
          const chosen = actionId === id;
          return (
            <button
              key={id}
              type="button"
              className="home-task-card"
              aria-pressed={chosen}
              disabled={working}
              onClick={() => {
                setChosenAction(id);
                setConfirmed(false);
              }}
            >
              <span className="home-task-card-top">
                <span className="home-task-card-icon" aria-hidden="true">
                  {TASK_ICONS[id] ?? "✨"}
                </span>
                <span className="home-task-card-time">
                  <Clock3 size={12} aria-hidden="true" />
                  {homeTaskSeconds(id)}s
                </span>
              </span>
              <span className="home-task-card-price">{taskPriceLabel(option.cost)}</span>
              <span className="home-task-card-title">{option.name}</span>
              <span className="home-task-card-effects">
                {Object.entries(option.needs)
                  .filter(([, value]) => (value ?? 0) > 0)
                  .map(([need]) => (
                    <em key={need}>+{NEED_RULES[need as NeedName].label}</em>
                  ))}
                {option.skill && option.skillXp > 0 && (
                  <em>
                    +{option.skillXp} {option.skill} XP
                  </em>
                )}
              </span>
            </button>
          );
        })}
      </div>
      {cooking && (
        <div className="home-meal-groups" role="radiogroup" aria-label="Meal preference">
          {MEAL_TIERS.map((tier) => (
            <section key={tier.id} className="home-meal-group">
              <h3 className="home-meal-tier">{tier.label}</h3>
              <div className="home-meal-grid">
                {MEALS.filter((item) => item.tier === tier.id).map((item) => (
                  <label
                    key={item.id}
                    className={`home-meal-card${meal === item.id ? " is-selected" : ""}`}
                  >
                    <input
                      className="sr-only"
                      type="radio"
                      name="home-meal-preference"
                      value={item.id}
                      aria-label={item.name}
                      checked={meal === item.id}
                      disabled={working}
                      onChange={() => {
                        setMeal(item.id);
                        setConfirmed(false);
                      }}
                    />
                    <span className="home-meal-top">
                      <span className="home-meal-symbol" aria-hidden="true">
                        {item.symbol}
                      </span>
                      <span className="home-meal-time">
                        <Clock3 size={12} aria-hidden="true" />
                        {homeTaskSeconds(actionId)}s
                      </span>
                    </span>
                    <span className="home-meal-price">
                      {action.cost > 0 ? formatNaira(action.cost) : "Free"}
                    </span>
                    <strong>{item.name}</strong>
                    <span className="home-meal-chips" aria-hidden="true">
                      {Object.entries(action.needs)
                        .filter(([, value]) => (value ?? 0) > 0)
                        .map(([need]) => (
                          <span key={need}>+{NEED_RULES[need as NeedName].label}</span>
                        ))}
                    </span>
                  </label>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      {cooking && (
        <p className="home-meal-note">All meal choices have the time and benefits shown above.</p>
      )}
      {/* Always rendered so the notice never pushes the controls down when it appears. */}
      <p
        className="home-task-notice"
        role={noticeText ? (error ? "alert" : "status") : undefined}
        aria-hidden={noticeText ? undefined : true}
      >
        {noticeText}
      </p>
      {confirmed && (
        <p className="home-task-confirmation" role="status">
          Needs updated — {action.outcome}
        </p>
      )}
      <button
        type="button"
        className={`home-task-start${working ? " is-pending" : ""}`}
        disabled={!!disabledReason || !!cookBlock || working}
        aria-busy={working}
        onClick={() => void runAccessory()}
      >
        {working ? (
          <span className="home-task-button-label">
            <span className="home-task-spinner" aria-hidden="true" />
            Starting {actionLabel.toLowerCase()}…
          </span>
        ) : confirmed ? (
          <span className="home-task-button-label">
            <Check size={17} aria-hidden="true" />
            {actionLabel} again
          </span>
        ) : (
          actionLabel
        )}
      </button>
    </section>
  );
}
