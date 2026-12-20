import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUp,
  Armchair,
  BadgeCheck,
  FilePlus,
  FileText,
  Gavel,
  ListOrdered,
  ClipboardList,
  ShieldAlert,
  Sparkles,
  Coffee,
  CupSoda,
  DoorOpen,
  Footprints,
  Mountain,
  Orbit,
  Target,
  Waves,
  X,
  type LucideIcon,
} from "lucide-react";
import type { SceneAction } from "@/lib/scene-object-actions";
import "./scene-sheet.css";

const ACTION_ICONS: Record<string, LucideIcon> = {
  "sit-down": Armchair,
  "stand-up": ArrowUp,
  register: ClipboardList,
  "check-in": BadgeCheck,
  queue: ListOrdered,
  report: ShieldAlert,
  "file-case": FilePlus,
  "case-status": FileText,
  hearing: Gavel,
  swing: Orbit,
  "cool-off": Waves,
  "order-snack": Coffee,
  "park-menu": ClipboardList,
  "order-drink": CupSoda,
  "use-restroom": DoorOpen,
  "play-hopscotch": Footprints,
  "kick-ball": Target,
  "climb-frame": Mountain,
};

type Props = {
  title: string;
  subtitle: string;
  actions: readonly SceneAction[];
  /** Local result of the last action. Empty until one has been taken. */
  receipt: string;
  /** 0 to 1 while a timed action runs. The actions are paused until it finishes. */
  progress?: number | null;
  onAction: (action: SceneAction) => void;
  onClose: () => void;
};

/**
 * Bottom sheet for a tapped scene object. It mirrors the furniture actions sheet:
 * a heading with a close button, a grid of action cards, and Escape to dismiss.
 */
export function SceneObjectSheet({
  title,
  subtitle,
  actions,
  receipt,
  progress = null,
  onAction,
  onClose,
}: Props) {
  const busy = progress !== null;
  const panel = useRef<HTMLElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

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

  // Portalled to the body: the venue scene is its own stacking context, so the sheet must sit
  // outside it to rise above the bottom bar.
  return createPortal(
    <section
      ref={panel}
      className="scene-sheet scene-object-sheet"
      role="region"
      aria-label={`${title} actions`}
      tabIndex={-1}
    >
      <header className="scene-sheet-heading">
        <div className="scene-sheet-title">
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        <button
          ref={closeButton}
          type="button"
          className="scene-sheet-close"
          aria-label="Close actions"
          onClick={onClose}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </header>

      <div className="scene-sheet-body">
        <div className="scene-action-grid">
          {actions.map((action) => {
            const Icon = ACTION_ICONS[action.id] ?? Sparkles;
            return (
              <button
                key={action.id}
                type="button"
                className="scene-action-card"
                disabled={busy}
                onClick={() => onAction(action)}
              >
                <span className="scene-action-top">
                  <span className="scene-action-icon">
                    <Icon size={22} aria-hidden="true" />
                  </span>
                </span>
                <span className="scene-action-name">{action.label}</span>
                <span className="scene-action-description">{action.description}</span>
              </button>
            );
          })}
        </div>
        {busy && (
          <div
            role="progressbar"
            aria-label="Action in progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full bg-primary transition-[width] duration-100"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
        )}
        {receipt && (
          <p className="scene-task-notice" role="status">
            {receipt}
          </p>
        )}
      </div>
    </section>,
    document.body,
  );
}
