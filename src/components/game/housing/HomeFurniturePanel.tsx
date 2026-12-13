import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Armchair,
  ArrowLeft,
  BedDouble,
  BookOpen,
  Clock3,
  Dumbbell,
  CookingPot,
  Flower2,
  Monitor,
  ShowerHead,
  Sparkles,
  Toilet,
  TvMinimal,
  X,
  type LucideIcon,
} from "lucide-react";
import { homeFurnitureActions, homeTaskSeconds } from "@/lib/home-furniture-actions";
import { homeFurnitureLabel } from "@/lib/home-furniture-label";
import { ACTION_CATALOG, type LifeActionId } from "@/lib/life-simulation";
import type { HousePlacement } from "./HouseRoomScene";
import { HomeCookRecipes } from "./HomeCookRecipes";
import { fetchFridgeMeals } from "@/lib/game";
import { isReadyFood } from "./fridge-sheet-data";
import { ActionEffects } from "./action-card-parts";
import { actionCostLabel, effectsOf } from "./action-card-data";
import "@/components/ui/bottom-sheet.css";

type Props = {
  placement: HousePlacement;
  roomLabel: string;
  disabledReason: string | null;
  pending: boolean;
  error: string;
  diningTable: boolean;
  onClose: () => void;
  onUse: (action: LifeActionId, meal?: string) => Promise<boolean>;
};

const ACTION_ICONS: Partial<Record<LifeActionId, LucideIcon>> = {
  sleep: BedDouble,
  nap: BedDouble,
  read_bed: BedDouble,
  relax_sofa: Armchair,
  stretch_sofa: Armchair,
  cook: CookingPot,
  eat: CookingPot,
  shower: ShowerHead,
  wash_hands: ShowerHead,
  toilet: Toilet,
  clean_toilet: Toilet,
  study_computer: Monitor,
  browse_computer: Monitor,
  watch_tv: TvMinimal,
  educational_tv: TvMinimal,
  tend_plant: Flower2,
  prune_plant: Flower2,
  lift_weights: Dumbbell,
  stretch_yoga: Sparkles,
  rest_ottoman: Armchair,
  read_lamp: BookOpen,
};

/** Furniture sheet: lists every action for this furniture at once. Cook opens its recipe list here. */
export function HomeFurniturePanel({
  placement,
  roomLabel,
  disabledReason,
  pending,
  error,
  diningTable,
  onClose,
  onUse,
}: Props) {
  const [view, setView] = useState<"actions" | "cook" | "eat">("actions");
  const fridge = useQuery({ queryKey: ["food-fridge"], queryFn: fetchFridgeMeals });
  const readyMeals = (fridge.data ?? []).filter(isReadyFood);
  const inFlight = useRef(false);
  const [starting, setStarting] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const label = homeFurnitureLabel(placement.item_id);
  const actions = homeFurnitureActions(placement.item_id);
  const working = pending || starting;

  useEffect(() => {
    const previous = document.activeElement;
    closeButton.current?.focus({ preventScroll: true });
    const dismiss = () => onCloseRef.current();
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      dismiss();
    };
    window.addEventListener("keydown", escape);
    window.addEventListener("osogbo-hud-dismiss-panels", dismiss);
    return () => {
      window.removeEventListener("keydown", escape);
      window.removeEventListener("osogbo-hud-dismiss-panels", dismiss);
      if (
        previous instanceof HTMLElement &&
        previous.isConnected &&
        document.activeElement === document.body
      )
        previous.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (view !== "actions") panel.current?.focus({ preventScroll: true });
  }, [view]);

  const run = async (action: LifeActionId, meal?: string) => {
    if (inFlight.current || pending || disabledReason) return;
    inFlight.current = true;
    setStarting(true);
    try {
      const started = await (meal === undefined ? onUse(action) : onUse(action, meal));
      if (started) setView("actions");
    } finally {
      inFlight.current = false;
      setStarting(false);
    }
  };

  return (
    <section
      ref={panel}
      className="home-furniture-panel app-bottom-sheet"
      role="region"
      aria-label={`${label} actions`}
      aria-busy={working}
      tabIndex={-1}
    >
      <header className="home-furniture-heading">
        <div className="home-furniture-title">
          <h2>{label}</h2>
          <p>
            {homeFurnitureLabel(placement.category)} · {roomLabel}
          </p>
        </div>
        <button
          ref={closeButton}
          type="button"
          className="home-furniture-close"
          aria-label="Close furniture actions"
          onClick={onClose}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </header>

      <div className="home-furniture-body">
        {view === "cook" && (
          <>
            <button
              type="button"
              className="home-furniture-back"
              onClick={() => setView("actions")}
            >
              <ArrowLeft size={16} aria-hidden="true" /> All actions
            </button>
            <p className="home-furniture-eyebrow">Choose a recipe</p>
            <HomeCookRecipes
              disabledReason={disabledReason}
              pending={working}
              onCook={(meal) => void run("cook", meal)}
            />
          </>
        )}
        {view === "eat" && (
          <>
            <button
              type="button"
              className="home-furniture-back"
              onClick={() => setView("actions")}
            >
              <ArrowLeft size={16} aria-hidden="true" /> All actions
            </button>
            <p className="home-furniture-eyebrow">Choose a ready meal</p>
            <p className="home-fridge-note">
              {diningTable ? "+5 fun from your dining table." : "Buy a dining table for +5 fun."}
            </p>
            <ul className="home-fridge-list">
              {readyMeals.map((row) => (
                <li key={row.id} className="home-fridge-row">
                  <span className="home-fridge-name">
                    {row.item?.name ?? "Meal"}
                    <span className="home-fridge-qty"> × {row.quantity}</span>
                  </span>
                  <button
                    type="button"
                    className="home-eat-button"
                    disabled={!!disabledReason || working || !row.item}
                    onClick={() => row.item && void run("eat", row.item.slug)}
                  >
                    Eat
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {view === "actions" && (
          <>
            <p className="home-furniture-eyebrow">Available actions</p>
            {actions.length === 0 && (
              <p className="home-task-notice" role="status">
                Nothing to do with this yet.
              </p>
            )}
            {actions.includes("eat") && readyMeals.length === 0 && (
              <p className="home-task-notice" role="status">
                Cook or buy a ready meal first.
              </p>
            )}
            <div className="home-action-grid">
              {actions.map((id) => {
                const option = ACTION_CATALOG[id];
                const Icon = ACTION_ICONS[id] ?? Sparkles;
                return (
                  <button
                    key={id}
                    type="button"
                    className="home-action-card"
                    disabled={
                      !!disabledReason || working || (id === "eat" && readyMeals.length === 0)
                    }
                    onClick={() => {
                      if (id === "cook") setView("cook");
                      else if (id === "eat") setView("eat");
                      else void run(id);
                    }}
                  >
                    <span className="home-action-top">
                      <span className="home-action-icon">
                        <Icon size={22} aria-hidden="true" />
                      </span>
                      <span className="home-action-time">
                        <Clock3 size={12} aria-hidden="true" />
                        {homeTaskSeconds(id)}s
                      </span>
                    </span>
                    <span className="home-action-price">{actionCostLabel(option.cost)}</span>
                    <span className="home-action-name">{option.name}</span>
                    <ActionEffects effects={effectsOf(option.needs)} />
                  </button>
                );
              })}
            </div>
          </>
        )}
        {(disabledReason || error) && (
          <p className="home-task-notice" role={error ? "alert" : "status"}>
            {error || disabledReason}
          </p>
        )}
      </div>
    </section>
  );
}
