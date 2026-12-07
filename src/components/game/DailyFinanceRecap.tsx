import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  fetchFinanceForWindow,
  previousLagosDay,
  summarizeDay,
  type FinanceGroup,
} from "@/lib/daily-finance";
import { formatNaira } from "@/lib/game";
import "@/components/game/daily-finance-recap.css";

/** Once per game entry: the layout remounts when the player enters, and this tab keeps the flag. */
const SEEN_KEY = "osogbo:daily-finance-recap-shown";

function alreadyShownThisEntry(): boolean {
  try {
    return window.sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markShownThisEntry() {
  try {
    window.sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    // Storage can be blocked; the popup then shows once per mount, which is still correct.
  }
}

const ROWS: { group: FinanceGroup; label: string; positive: boolean }[] = [
  { group: "active", label: "Active income", positive: true },
  { group: "passive", label: "Passive income", positive: true },
  { group: "living", label: "Living expenses", positive: false },
  { group: "lifestyle", label: "Lifestyle & events", positive: false },
];

/** Counts a number up to its value once, skipped entirely for reduced motion. */
function useCountUp(target: number, enabled: boolean, durationMs = 900): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setValue(target);
      return;
    }
    let frame = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / durationMs);
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, enabled, durationMs]);
  return value;
}

export function DailyFinanceRecap() {
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    if (checked) return;
    setChecked(true);
    if (!alreadyShownThisEntry()) {
      markShownThisEntry();
      setOpen(true);
    }
  }, [checked]);
  // The recap reports the Lagos day that has just finished, not the day in progress.
  const window = previousLagosDay(new Date());
  const day = useQuery({
    queryKey: ["dailyFinance", window.from.toISOString()],
    queryFn: () => fetchFinanceForWindow(window),
    enabled: open,
    staleTime: Infinity,
    retry: false,
  });
  const summary = day.data ? summarizeDay(day.data) : null;
  const net = useCountUp(Math.abs(summary?.net ?? 0), summary !== null);
  const largest = summary ? Math.max(1, ...Object.values(summary.totals)) : 1;
  const dateLabel = new Date(window.from.getTime() + 12 * 60 * 60_000).toLocaleDateString("en-NG", {
    timeZone: "Africa/Lagos",
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="daily-finance-dialog">
        <header className="daily-finance-hero">
          <p className="daily-finance-kicker">Yesterday · {dateLabel}</p>
          <DialogTitle>Your money yesterday</DialogTitle>
          <DialogDescription className="daily-finance-sub">
            Lagos time, midnight to midnight.
          </DialogDescription>
          {summary && (
            <p className="daily-finance-net" aria-live="polite">
              <span className={summary.net >= 0 ? "daily-finance-in" : "daily-finance-out"}>
                {summary.net >= 0 ? "+" : "−"}
                {formatNaira(net)}
              </span>
              <small>net</small>
            </p>
          )}
        </header>

        {day.isPending && (
          <p role="status" className="daily-finance-status">
            Counting yesterday&apos;s money…
          </p>
        )}
        {day.isError && (
          <p role="alert" className="daily-finance-status">
            Recap unavailable.{" "}
            <button type="button" onClick={() => void day.refetch()}>
              Try again
            </button>
          </p>
        )}

        {summary && (
          <ul className="daily-finance-rows">
            {ROWS.map((row, index) => {
              const amount = summary.totals[row.group];
              return (
                <li
                  key={row.group}
                  className="daily-finance-row"
                  style={{ animationDelay: `${120 + index * 90}ms` }}
                >
                  <div className="daily-finance-row-head">
                    <span>{row.label}</span>
                    <span className={row.positive ? "daily-finance-in" : "daily-finance-out"}>
                      {row.positive ? "+" : "−"}
                      {formatNaira(amount)}
                    </span>
                  </div>
                  <div className="daily-finance-bar" aria-hidden="true">
                    <span
                      className={row.positive ? "is-in" : "is-out"}
                      style={{
                        width: `${Math.round((amount / largest) * 100)}%`,
                        animationDelay: `${220 + index * 90}ms`,
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="daily-finance-actions">
          <button type="button" className="daily-finance-primary" onClick={() => setOpen(false)}>
            Got it
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
