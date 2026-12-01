import { useCallback, useState } from "react";
import type { WalkPoint } from "@/game/grid-walk-path";
import { nearestSceneInteraction } from "@/game/scene-interaction-proximity";
import "./scene-interactions.css";

export type ContextualVenueTarget = {
  id: string;
  label: string;
  point: WalkPoint;
  run: () => void;
  disabledReason?: string;
};

export function useContextualVenueTarget() {
  const [selected, setSelected] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const clear = useCallback(() => { setSelected(null); setDismissed(null); setOpen(false); }, []);
  return {
    open, clear,
    setOpen(value: boolean) { setOpen(value); if (value) setSelected(null); },
    select(id: string) { setSelected(id); setDismissed(null); setOpen(false); },
    dismiss(id: string) { setSelected(null); setDismissed(id); },
    resolve(targets: readonly ContextualVenueTarget[], player: WalkPoint, blocked: boolean) {
      if (blocked || open) return undefined;
      const manual = targets.find((target) => target.id === selected);
      const nearby = nearestSceneInteraction(targets, player);
      return manual ?? (nearby?.id !== dismissed ? nearby ?? undefined : undefined);
    },
  };
}

export function ContextualVenueControls({ targets, interaction, disabled, status, failed }: {
  targets: readonly ContextualVenueTarget[];
  interaction: ReturnType<typeof useContextualVenueTarget>;
  disabled: boolean;
  status: string;
  failed: boolean;
}) {
  return (
    <>
      <div className="hospital-context-controls">
        {failed && <p role="alert">The 3D scene could not load.</p>}
        <details className="hospital-destination-menu" open={interaction.open}
          onToggle={(event) => interaction.setOpen(event.currentTarget.open)}>
          <summary className="scene-interaction-pill">Destinations</summary>
          <nav className="hospital-destination-list" aria-label="Venue destinations">
            {targets.map((target) => (
              <button key={target.id} type="button" className="scene-interaction-pill"
                disabled={disabled || !!target.disabledReason} onClick={target.run}>
                {target.label}{target.disabledReason && <small>{target.disabledReason}</small>}
              </button>
            ))}
          </nav>
        </details>
      </div>
      <div role="status" className="hospital-context-status">{status}</div>
    </>
  );
}
