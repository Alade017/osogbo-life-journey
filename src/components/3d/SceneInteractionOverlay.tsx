import { SceneHtml } from "./SceneHtml";
import { SceneInteractionPills, type SceneInteractionAction } from "@/components/game/SceneInteractionPills";

/** Mount only for the active target; projection is handled by the existing scene overlay. */
export function SceneInteractionOverlay({
  position,
  targetId,
  targetLabel,
  actions,
  onDismiss,
  busy,
}: {
  position: [number, number, number];
  targetId: string;
  targetLabel: string;
  actions: readonly SceneInteractionAction[];
  onDismiss: () => void;
  busy?: boolean;
}) {
  if (!actions.length) return null;
  return (
    <SceneHtml position={position} center keepInViewport pointerEvents="none">
      <SceneInteractionPills key={targetId} targetId={targetId} targetLabel={targetLabel}
        actions={actions} onDismiss={onDismiss} busy={busy ?? false} />
    </SceneHtml>
  );
}
