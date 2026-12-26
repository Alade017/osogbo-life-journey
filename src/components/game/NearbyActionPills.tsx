import type { NearbyAction, NearbyActionId } from "@/game/nearby-actions";

/** The action pills floating above the nearest target. Plain DOM, so it can sit in the scene overlay. */
export function NearbyActionPills({
  actions,
  onAction,
}: {
  actions: readonly NearbyAction[];
  onAction: (id: NearbyActionId) => void;
}) {
  return (
    <div className="scene-action-pills" role="group" aria-label="Nearby actions">
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          className={
            action.id === "primary"
              ? "scene-action-pill scene-action-pill--primary"
              : "scene-action-pill"
          }
          disabled={action.disabled}
          onClick={() => onAction(action.id)}
        >
          {action.label}
          {action.id === "primary" && <kbd aria-hidden="true">E</kbd>}
        </button>
      ))}
    </div>
  );
}
