import { useEffect, useState } from "react";
import type { PlaceTimer } from "@/components/map/PlaceActionMenu";
import { activityIcon } from "@/lib/activity-icon";
import { formatCountdown } from "@/lib/time-policy";

const RING_RADIUS = 30;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/**
 * A running timed activity: the action's icon in the middle of a ring that empties as the
 * time runs out, with the remaining time in a small badge on the ring.
 * The start time is taken when this first sees the timer, so the ring starts full at that point.
 */
export function ActionTimerRing({
  timer,
  onCancel,
  cancelling = false,
}: {
  timer: PlaceTimer;
  /** When given, tapping the ring asks once, then a second tap within 3 seconds cancels. */
  onCancel?: () => void;
  cancelling?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const id = window.setTimeout(() => setArmed(false), 3000);
    return () => window.clearTimeout(id);
  }, [armed]);

  const endsAt = Date.parse(timer.ends_at);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setStartedAt(Date.now());
  }, [timer.ends_at]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  const total = Math.max(endsAt - startedAt, 1000);
  const remainingMs = Math.max(0, endsAt - now);
  const progress = Math.min(1, remainingMs / total);
  const remainingSeconds = Math.ceil(remainingMs / 1000);
  const time = formatCountdown(remainingSeconds);

  const interactive = !!onCancel;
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
          strokeDashoffset={RING_LENGTH * (1 - progress)}
          transform="rotate(-90 36 36)"
        />
      </svg>
      <span className="action-timer-icon" aria-hidden="true">
        {activityIcon(timer.label)}
      </span>
      <span className="action-timer-time" aria-hidden="true">
        {armed ? "Cancel?" : time}
      </span>
    </>
  );
  if (!interactive) {
    return (
      <div className="action-timer-ring" role="timer" aria-label={`${timer.label}, ${time} left`}>
        {content}
      </div>
    );
  }
  return (
    <button
      type="button"
      className={`action-timer-ring is-interactive${armed ? " is-armed" : ""}`}
      disabled={cancelling}
      aria-label={
        armed
          ? `Tap again to cancel ${timer.label}`
          : `${timer.label}, ${time} left. Tap to cancel.`
      }
      onClick={() => {
        if (!armed) {
          setArmed(true);
          return;
        }
        setArmed(false);
        onCancel?.();
      }}
    >
      {content}
    </button>
  );
}
