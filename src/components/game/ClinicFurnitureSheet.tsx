import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Accessibility,
  Armchair,
  Baby,
  BedDouble,
  BedSingle,
  Briefcase,
  CalendarPlus,
  Clock,
  Clock3,
  ClipboardList,
  FileText,
  FlaskConical,
  GlassWater,
  HeartPulse,
  Info,
  LogIn,
  MessageCircleQuestion,
  ScanLine,
  ScanSearch,
  Siren,
  Smartphone,
  Stethoscope,
  Syringe,
  TestTube,
  UserRound,
  UserRoundCheck,
  X,
  BookOpen,
  type LucideIcon,
} from "lucide-react";
import {
  CLINIC_FIXTURE_ACTIONS,
  type ClinicActionIcon,
  type ClinicFurnitureAction,
} from "@/game/clinic-furniture";
import { supabase } from "@/integrations/supabase/client";
import "@/components/ui/bottom-sheet.css";
import "@/components/ui/action-sheet.css";
import "./clinic-furniture-sheet.css";

const ACTION_ICONS: Record<ClinicActionIcon, LucideIcon> = {
  CalendarPlus,
  LogIn,
  Info,
  ClipboardList,
  HeartPulse,
  Clock,
  BookOpen,
  Armchair,
  FileText,
  Stethoscope,
  UserRound,
  Briefcase,
  BedDouble,
  GlassWater,
  Smartphone,
  Accessibility,
  BedSingle,
  Baby,
  MessageCircleQuestion,
  UserRoundCheck,
  TestTube,
  Syringe,
  FlaskConical,
  ScanLine,
  ScanSearch,
  Siren,
};

function priceLabel(priceNaira: number) {
  return priceNaira === 0 ? "Free" : `₦${priceNaira.toLocaleString("en-NG")}`;
}

function effectChips(effects: NonNullable<ClinicFurnitureAction["effects"]>) {
  const chips: { key: string; text: string; stat: "health" | "stress"; value: number }[] = [];
  for (const stat of ["health", "stress"] as const) {
    const value = effects[stat];
    if (value) {
      chips.push({
        key: stat,
        text: `${value > 0 ? "+" : "−"}${Math.abs(value)} ${stat}`,
        stat,
        value,
      });
    }
  }
  return chips;
}

type ClinicVisitResult = { health: number; stress: number };

function ClinicActionCard({
  action,
  busy,
  disabled,
  missingLabel,
  onPerform,
}: {
  action: ClinicFurnitureAction;
  busy: boolean;
  disabled: boolean;
  missingLabel: string;
  onPerform: (action: ClinicFurnitureAction) => void;
}) {
  const Icon = ACTION_ICONS[action.icon];
  const chips = action.effects ? effectChips(action.effects) : [];
  return (
    <li>
      <button
        type="button"
        className="clinic-action-card"
        disabled={disabled || busy}
        onClick={() => onPerform(action)}
      >
        <span className="clinic-action-top">
          <span className="clinic-action-icon">
            <Icon size={22} aria-hidden="true" />
          </span>
          <span className="clinic-action-time">
            <Clock3 size={12} aria-hidden="true" />
            {action.durationSeconds}s
          </span>
        </span>
        <span className="clinic-action-price">{priceLabel(action.priceNaira)}</span>
        <span className="clinic-action-name">{action.label}</span>
        {chips.length > 0 && (
          <span className="clinic-action-effects">
            {chips.map((chip) => (
              <span key={chip.key} className="clinic-effect" data-stat={chip.stat}>
                {chip.text}
              </span>
            ))}
          </span>
        )}
        {disabled && <span className="clinic-action-missing">{missingLabel}</span>}
      </button>
    </li>
  );
}

type Props = {
  fixtureId: string;
  label: string;
  /** Whether a clinic accident is happening now; gates the emergency action. */
  accidentActive: boolean;
  onClose: () => void;
};

/** Bottom sheet opened by tapping clinic furniture. Uses the house furniture panel's classes and styling. Actions with effects are performed on the server. */
export function ClinicFurnitureSheet({ fixtureId, label, accidentActive, onClose }: Props) {
  const actions = CLINIC_FIXTURE_ACTIONS[fixtureId] ?? [];
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [result, setResult] = useState<string>("");
  const queryClient = useQueryClient();

  const perform = async (action: ClinicFurnitureAction) => {
    setBusyAction(action.id);
    setResult("");
    // The function is new and not yet in the generated Supabase types, so its name and result are checked here.
    const { data, error } = await supabase.rpc(
      "clinic_visit_action" as never,
      { p_action: action.id, p_request: crypto.randomUUID() } as never,
    );
    setBusyAction(null);
    if (error) {
      setResult(error.message);
      return;
    }
    const visit = data as unknown as ClinicVisitResult;
    setResult(`Health ${visit.health} · Stress ${visit.stress}`);
    void queryClient.invalidateQueries({ queryKey: ["clinicHealth"] });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <section
      className="home-furniture-panel app-bottom-sheet clinic-furniture-sheet action-sheet"
      role="region"
      aria-label={`${label} actions`}
    >
      <div className="clinic-sheet-tools">
        <button
          type="button"
          className="home-furniture-close"
          aria-label="Close furniture actions"
          onClick={onClose}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <div className="home-furniture-body">
        <p className="home-furniture-eyebrow">Available actions</p>
        {actions.length === 0 ? (
          <p className="clinic-action-empty">No actions here yet.</p>
        ) : (
          <ul className="clinic-action-grid">
            {actions.map((action) => (
              <ClinicActionCard
                key={action.id}
                action={action}
                busy={busyAction === action.id}
                disabled={!action.effects || (action.requiresAccident === true && !accidentActive)}
                missingLabel={
                  action.requiresAccident && !accidentActive
                    ? "No emergency right now"
                    : "Not available yet"
                }
                onPerform={perform}
              />
            ))}
          </ul>
        )}
        {result && (
          <p className="clinic-visit-result" role="status">
            {result}
          </p>
        )}
      </div>
    </section>
  );
}
