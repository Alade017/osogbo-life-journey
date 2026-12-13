import { useEffect, useRef, useState } from "react";
import {
  Armchair,
  ArrowLeft,
  BedDouble,
  Clock3,
  CookingPot,
  Flower2,
  Monitor,
  Package,
  ShowerHead,
  Sparkles,
  Toilet,
  TvMinimal,
  X,
  type LucideIcon,
} from "lucide-react";
import { formatNaira } from "@/lib/game";
import { homeFurnitureActions, homeTaskSeconds } from "@/lib/home-furniture-actions";
import { homeFurnitureLabel } from "@/lib/home-furniture-label";
import {
  ACTION_CATALOG,
  NEED_RULES,
  type LifeActionId,
  type NeedName,
} from "@/lib/life-simulation";
import type { HousePlacement } from "./HouseRoomScene";
import { HomeCookRecipes } from "./HomeCookRecipes";
import "@/components/ui/bottom-sheet.css";

type Props = {
  placement: HousePlacement;
  roomLabel: string;
  disabledReason: string | null;
  pending: boolean;
  error: string;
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
};

function costLabel(cost: number) {
  return cost > 0 ? formatNaira(cost) : "Free";
}

/** Furniture sheet: lists every action for this furniture at once. Cook opens its recipe list here. */
export function HomeFurniturePanel({
  placement,
  roomLabel,
  disabledReason,
  pending,
  error,
  onClose,
  onUse,
}: Props) {
  const [view, setView] = useState<"actions" | "cook">("actions");
  const inFlight = useRef(false);
  const [starting, setStarting] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const label = homeFurnitureLabel(placement.item_id);
  const actions = homeFurnitureActions(placement.item_id);
  const working = pending || starting;
  const ItemIcon = actions[0] ? (ACTION_ICONS[actions[0]] ?? Package) : Package;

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
    <>
      <section
        ref={panel}
        className="home-furniture-panel app-bottom-sheet"
        role="region"
        aria-label={`${label} actions`}
        aria-busy={working}
        tabIndex={-1}
      >
        <header className="home-furniture-heading">
          <span className="home-furniture-icon">
            <ItemIcon size={28} aria-hidden="true" />
          </span>
          <div className="home-furniture-title">
            <h2>{label}</h2>
            <p>
              {homeFurnitureLabel(placement.category)} · {roomLabel}
            </p>
            {!disabledReason && actions.length > 0 && (
              <span className="home-furniture-availability">Walk to use</span>
            )}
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
          {view === "actions" && (
            <>
              <p className="home-furniture-eyebrow">Available actions</p>
              {actions.length === 0 && (
                <p className="home-task-notice" role="status">
                  Nothing to do with this yet.
                </p>
              )}
              <div className="home-furniture-actions">
                {actions.map((id) => {
                  const option = ACTION_CATALOG[id];
                  const Icon = ACTION_ICONS[id] ?? Sparkles;
                  const needs = Object.entries(option.needs)
                    .filter(([, value]) => (value ?? 0) > 0)
                    .map(([need]) => `+${NEED_RULES[need as NeedName].label}`)
                    .join(" ");
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={!!disabledReason || working}
                      onClick={() => (id === "cook" ? setView("cook") : void run(id))}
                    >
                      <Icon size={27} aria-hidden="true" />
                      <span>
                        <strong>{option.name}</strong>
                        <small>
                          <Clock3 size={11} aria-hidden="true" /> {homeTaskSeconds(id)}s ·{" "}
                          {costLabel(option.cost)}
                          {needs ? ` · ${needs}` : ""}
                        </small>
                      </span>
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
      <aside className="home-selection-toast" aria-label="Selected furniture">
        <ItemIcon size={27} aria-hidden="true" />
        <span>
          <strong>{label} selected</strong>
          <small>Choose an action to continue.</small>
        </span>
      </aside>
    </>
  );
}
