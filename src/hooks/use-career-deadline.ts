import { useEffect, useState } from "react";

/** Tick only while a real server timestamp is in the future. */
export function useCareerDeadline(deadline: number): number {
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (!Number.isFinite(deadline) || deadline <= Date.now()) return;
    let timer: ReturnType<typeof setTimeout>;
    function update() {
      const now = Date.now();
      setTick(now);
      if (now < deadline) timer = setTimeout(update, Math.min(1000, deadline - now));
    }
    update();
    return () => clearTimeout(timer);
  }, [deadline]);
  return Math.max(tick, Date.now());
}
