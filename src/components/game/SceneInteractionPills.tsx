import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import "./scene-interactions.css";

export type SceneInteractionAction = {
  id: string;
  label: string;
  onSelect: () => void;
  icon?: ReactNode;
  disabledReason?: string;
};

export function SceneInteractionPills({
  targetId,
  targetLabel,
  actions,
  onDismiss,
  busy = false,
}: {
  targetId: string;
  targetLabel: string;
  actions: readonly SceneInteractionAction[];
  onDismiss: () => void;
  busy?: boolean;
}) {
  const [expandedTarget, setExpandedTarget] = useState<string | null>(null);
  const expanded = expandedTarget === targetId;
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        onDismiss();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onDismiss]);
  if (!actions.length) return null;
  const overflow = actions.length > 4;
  const visible = expanded || !overflow ? actions : actions.slice(0, 3);
  return (
    <div className="scene-interaction-pills" role="group" aria-label={targetLabel}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}>
      {visible.map((action) => (
        <button key={action.id} type="button" disabled={busy || !!action.disabledReason}
          className="scene-interaction-pill" onClick={action.onSelect}>
          {action.icon && <span aria-hidden="true">{action.icon}</span>}
          <span>{action.label}{action.disabledReason && <small>{action.disabledReason}</small>}</span>
        </button>
      ))}
      {overflow && <button type="button" className="scene-interaction-pill"
        aria-expanded={expanded} onClick={() => setExpandedTarget(expanded ? null : targetId)}>
        {expanded ? "Less" : "More"}
      </button>}
      <button type="button" className="scene-interaction-pill scene-interaction-dismiss"
        aria-label="Dismiss interactions" onClick={onDismiss}>×</button>
    </div>
  );
}
