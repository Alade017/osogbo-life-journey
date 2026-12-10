import { Html } from "@react-three/drei";
import { ringSlotFor, type FixtureViewAction } from "@/lib/venue-fixture-actions";

const SLOT_AREAS = { top: "top", right: "right", bottom: "bottom", left: "left" } as const;

/**
 * Up to four view actions around a tapped object: top, right, bottom and left, shown together.
 * Rendered as a 3D-anchored HTML overlay so it stays on the object.
 */
export function FixtureActionRing({
  actions,
  onAction,
}: {
  actions: readonly FixtureViewAction[];
  onAction: (action: FixtureViewAction) => void;
}) {
  if (!actions.length) return null;
  return (
    <Html position={[0, 1.7, 0]} center zIndexRange={[20, 0]}>
      <div
        role="group"
        aria-label="Actions for this object"
        style={{
          display: "grid",
          gridTemplateAreas: '". top ." "left . right" ". bottom ."',
          gap: 6,
          width: 220,
        }}
      >
        {actions.map((action, index) => {
          const slot = ringSlotFor(index);
          return (
            <button
              key={action.id}
              type="button"
              onClick={() => onAction(action)}
              style={{
                gridArea: SLOT_AREAS[slot],
                justifySelf: "center",
                borderRadius: 999,
                border: "1px solid rgba(255,255,255,0.6)",
                background: "rgba(24,36,30,0.92)",
                color: "#fff",
                padding: "6px 12px",
                fontSize: 13,
                fontWeight: 600,
                whiteSpace: "nowrap",
                cursor: "pointer",
              }}
            >
              {action.label}
            </button>
          );
        })}
      </div>
    </Html>
  );
}
