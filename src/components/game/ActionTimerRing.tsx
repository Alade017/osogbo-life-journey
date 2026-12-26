import { useEffect, useState } from "react";
import type { PlaceTimer } from "@/components/map/PlaceActionMenu";
import { activityIcon } from "@/lib/activity-icon";
import { formatCountdown } from "@/lib/time-policy";
import { TimerRing } from "@/components/game/TimerRing";

/**
 * A running venue activity. The start time is taken when this first sees the timer,
 * so the ring starts full at that point.
 */
export function ActionTimerRing({
  timer,
  onCancel,
  cancelling = false,
}: {
  timer: PlaceTimer;
  onCancel?: (() => void) | undefined;
  cancelling?: boolean;
}) {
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
  return (
    <TimerRing
      icon={activityIcon(timer.label)}
      label={timer.label}
      time={formatCountdown(Math.ceil(remainingMs / 1000))}
      progress={remainingMs / total}
      onCancel={onCancel}
      cancelling={cancelling}
    />
  );
}
