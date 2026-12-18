import { useEffect, useState } from "react";

/** Compact activity indicator shared by venue and residential activities. */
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
  const circumference = 2 * Math.PI * 30;
  const content = (
    <>
      <span className="action-timer-glyph" aria-hidden="true">
        <svg viewBox="0 0 72 72">
          <circle cx="36" cy="36" r="30" className="action-timer-track" />
          <circle
            cx="36"
            cy="36"
            r="30"
            className="action-timer-progress"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - clamped)}
            transform="rotate(-90 36 36)"
          />
        </svg>
        <span className="action-timer-icon">{icon}</span>
      </span>
      <span className="action-timer-time">{armed ? "Cancel?" : time}</span>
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
