import { useEffect, useState } from "react";

const RING_RADIUS = 30;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/**
 * A running activity: an icon in the middle of a ring that empties as the time runs out,
 * with the remaining time on a small badge. Used on venue scenes and in the house.
 * With onCancel, tapping asks once, then a second tap within 3 seconds cancels.
 */
export function TimerRing({
  icon,
  label,
  time,
  progress,
  onCancel,
  cancelling = false,
}: {
  icon: string;
  label: string;
  time: string;
  /** 0 to 1: how much of the activity is left. */
  progress: number;
  onCancel?: (() => void) | undefined;
  cancelling?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const id = window.setTimeout(() => setArmed(false), 3000);
    return () => window.clearTimeout(id);
  }, [armed]);

  const clamped = Math.min(1, Math.max(0, progress));
  const content = (
    <>
      <svg viewBox="0 0 72 72" aria-hidden="true">
        <circle cx="36" cy="36" r={RING_RADIUS} className="action-timer-track" />
        <circle
          cx="36"
          cy="36"
          r={RING_RADIUS}
          className="action-timer-progress"
          strokeDasharray={RING_LENGTH}
          strokeDashoffset={RING_LENGTH * (1 - clamped)}
          transform="rotate(-90 36 36)"
        />
      </svg>
      <span className="action-timer-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="action-timer-time" aria-hidden="true">
        {armed ? "Cancel?" : time}
      </span>
    </>
  );

  if (!onCancel) {
    return (
      <div className="action-timer-ring" role="timer" aria-label={`${label}, ${time} left`}>
        {content}
      </div>
    );
  }
  return (
    <button
      type="button"
      className={`action-timer-ring is-interactive${armed ? " is-armed" : ""}`}
      disabled={cancelling}
      aria-label={armed ? `Tap again to cancel ${label}` : `${label}, ${time} left. Tap to cancel.`}
      onClick={() => {
        if (!armed) {
          setArmed(true);
          return;
        }
        setArmed(false);
        onCancel();
      }}
    >
      {content}
    </button>
  );
}
