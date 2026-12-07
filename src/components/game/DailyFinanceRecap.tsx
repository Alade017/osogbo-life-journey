import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  fetchTodayFinance,
  lagosDayStart,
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

const ROWS: { group: FinanceGroup; label: string; sources: string; positive: boolean }[] = [
  {
    group: "active",
    label: "Active income",
    sources: "Daily shift wages, freelance gigs, side hustles",
    positive: true,
  },
  {
    group: "passive",
    label: "Passive income",
    sources: "Rental properties, dividends, business revenue",
    positive: true,
  },
  {
    group: "living",
    label: "Living expenses",
    sources: "Prorated rent, utilities, groceries and meals",
    positive: false,
  },
  {
    group: "lifestyle",
    label: "Lifestyle & events",
    sources: "Commuting, social outings, repairs, medical bills",
    positive: false,
  },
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
  const today = useQuery({
    queryKey: ["dailyFinance", lagosDayStart(new Date()).toISOString()],
    queryFn: () => fetchTodayFinance(),
    enabled: open,
    staleTime: 0,
    retry: false,
  });
  const summary = today.data ? summarizeDay(today.data) : null;
  const net = useCountUp(Math.abs(summary?.net ?? 0), summary !== null);
  const largest = summary ? Math.max(1, ...Object.values(summary.totals)) : 1;
  const dateLabel = new Date().toLocaleDateString("en-NG", {
    timeZone: "Africa/Lagos",
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="daily-finance-dialog">
        <header className="daily-finance-hero">
          <p className="daily-finance-kicker">Daily finance recap · {dateLabel}</p>
          <DialogTitle>Your money today</DialogTitle>
          <DialogDescription className="daily-finance-sub">
            What came in and what went out since midnight, Lagos time.
          </DialogDescription>
          {summary && (
            <p className="daily-finance-net" aria-live="polite">
              <span className={summary.net >= 0 ? "daily-finance-in" : "daily-finance-out"}>
                {summary.net >= 0 ? "+" : "−"}
                {formatNaira(net)}
              </span>
              <small>net today</small>
            </p>
          )}
        </header>

        {today.isPending && (
          <p role="status" className="daily-finance-status">
            Counting today&apos;s money…
          </p>
        )}
        {today.isError && (
          <p role="alert" className="daily-finance-status">
            Recap unavailable.{" "}
            <button type="button" onClick={() => void today.refetch()}>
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
                  style={{ animationDelay: `${120 + index * 110}ms` }}
                >
                  <div className="daily-finance-row-head">
                    <strong>{row.label}</strong>
                    <span className={row.positive ? "daily-finance-in" : "daily-finance-out"}>
                      {row.positive ? "+" : "−"}
                      {formatNaira(amount)}
                    </span>
                  </div>
                  <p className="daily-finance-sources">{row.sources}</p>
                  <div className="daily-finance-bar" aria-hidden="true">
                    <span
                      className={row.positive ? "is-in" : "is-out"}
                      style={{
                        width: `${Math.round((amount / largest) * 100)}%`,
                        animationDelay: `${260 + index * 110}ms`,
                      }}
                    />
                  </div>
                  <small className="daily-finance-tag">
                    {row.positive ? "Positive cash flow" : "Negative cash flow"}
                  </small>
                </li>
              );
            })}
          </ul>
        )}

        <nav className="daily-finance-actions" aria-label="Money actions">
          <Link to="/jobs" onClick={() => setOpen(false)}>
            Find work
          </Link>
          <Link to="/wallet" onClick={() => setOpen(false)}>
            Open wallet
          </Link>
          <button type="button" className="daily-finance-primary" onClick={() => setOpen(false)}>
            Got it
          </button>
        </nav>
      </DialogContent>
    </Dialog>
  );
}
