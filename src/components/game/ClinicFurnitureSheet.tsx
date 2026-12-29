import { useEffect } from "react";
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
import "@/components/ui/bottom-sheet.css";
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
};

function priceLabel(priceNaira: number) {
  return priceNaira === 0 ? "Free" : `₦${priceNaira.toLocaleString("en-NG")}`;
}

function ClinicActionCard({ action }: { action: ClinicFurnitureAction }) {
  const Icon = ACTION_ICONS[action.icon];
  return (
    <li>
      <button type="button" className="clinic-action-card">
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
      </button>
    </li>
  );
}

type Props = {
  fixtureId: string;
  label: string;
  roomName: string;
  onClose: () => void;
};

/** Bottom sheet opened by tapping clinic furniture. Uses the house furniture panel's classes and styling. Actions are cosmetic for now. */
export function ClinicFurnitureSheet({ fixtureId, label, roomName, onClose }: Props) {
  const actions = CLINIC_FIXTURE_ACTIONS[fixtureId] ?? [];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <section
      className="home-furniture-panel app-bottom-sheet clinic-furniture-sheet"
      role="region"
      aria-label={`${label} actions`}
    >
      <header className="home-furniture-heading">
        <div className="home-furniture-title">
          <h2>{label}</h2>
          <p>{roomName}</p>
        </div>
        <button
          type="button"
          className="home-furniture-close"
          aria-label="Close furniture actions"
          onClick={onClose}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </header>

      <div className="home-furniture-body">
        <p className="home-furniture-eyebrow">Staff actions</p>
        {actions.length === 0 ? (
          <p className="clinic-action-empty">No actions here yet.</p>
        ) : (
          <ul className="clinic-action-grid">
            {actions.map((action) => (
              <ClinicActionCard key={action.id} action={action} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
