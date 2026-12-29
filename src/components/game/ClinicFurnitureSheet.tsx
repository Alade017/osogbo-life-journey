import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { CLINIC_FIXTURE_ACTIONS } from "@/game/clinic-furniture";
import "@/components/ui/bottom-sheet.css";
import "./clinic-furniture-sheet.css";

type Props = {
  fixtureId: string;
  label: string;
  roomName: string;
  onClose: () => void;
};

/** Bottom sheet opened by tapping clinic furniture. Uses the house furniture panel's classes and styling. Actions are cosmetic for now. */
export function ClinicFurnitureSheet({ fixtureId, label, roomName, onClose }: Props) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const actions = CLINIC_FIXTURE_ACTIONS[fixtureId] ?? [];

  useEffect(() => {
    closeButton.current?.focus();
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
        <p className="home-furniture-eyebrow">Staff actions</p>
        {actions.length === 0 ? (
          <p className="clinic-action-empty">No actions here yet.</p>
        ) : (
          <ul className="clinic-action-list">
            {actions.map((action) => (
              <li key={action.id} className="clinic-action-card">
                <span className="clinic-action-name">{action.label}</span>
                <span className="clinic-action-role">{action.role}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
