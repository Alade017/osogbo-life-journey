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

/** Bottom sheet opened by tapping clinic furniture. Lists its actions by the staff role that does them. Cosmetic for now. */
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
      className="clinic-furniture-sheet app-bottom-sheet"
      role="region"
      aria-label={`${label} actions`}
    >
      <header className="clinic-furniture-heading">
        <div>
          <h2>{label}</h2>
          <p>{roomName}</p>
        </div>
        <button
          ref={closeButton}
          type="button"
          className="clinic-furniture-close"
          aria-label="Close furniture actions"
          onClick={onClose}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </header>

      <p className="clinic-furniture-eyebrow">Staff actions</p>
      {actions.length === 0 ? (
        <p className="clinic-furniture-empty">No actions here yet.</p>
      ) : (
        <ul className="clinic-furniture-list">
          {actions.map((action) => (
            <li key={action.id} className="clinic-furniture-row">
              <span className="clinic-furniture-action">{action.label}</span>
              <span className="clinic-furniture-role">{action.role}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
