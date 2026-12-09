import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  fetchFinanceForWindow,
  previousLagosDay,
  summarizeDay,
  type FinanceGroup,
} from "@/lib/daily-finance";
import { formatNaira } from "@/lib/game";

/** The Lagos calendar day the popup was last shown on, kept per browser. */
const SHOWN_DAY_KEY = "osogbo:daily-finance-recap-day";

/** YYYY-MM-DD for a moment, read on the Lagos calendar. */
function lagosDayKey(date: Date): string {
  return date.toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
}

function shownToday(today: string): boolean {
  try {
    return window.localStorage.getItem(SHOWN_DAY_KEY) === today;
  } catch {
    return false;
  }
}

function markShownToday(today: string) {
  try {
    window.localStorage.setItem(SHOWN_DAY_KEY, today);
  } catch {
    // Storage can be blocked; the popup may then show again on the next entry.
  }
}

/** Counts a number up to its value once, skipped entirely for reduced motion. */
function useCountUp(target: number, enabled: boolean, durationMs = 900): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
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

const ROWS: { group: FinanceGroup; label: string; positive: boolean }[] = [
  { group: "active", label: "Active income", positive: true },
  { group: "passive", label: "Passive income", positive: true },
  { group: "living", label: "Living expenses", positive: false },
  { group: "lifestyle", label: "Lifestyle & events", positive: false },
];

/** Once per Lagos day: shows yesterday's money when the player first enters that day. */
export function DailyFinanceRecap() {
  const today = lagosDayKey(new Date());
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (shownToday(today)) return;
    markShownToday(today);
    setOpen(true);
  }, [today]);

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
  // Bars grow from zero once the rows are on screen, so the first frame is empty.
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    if (!summary) return;
    const frame = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(frame);
  }, [summary]);
  const largest = summary ? Math.max(1, ...Object.values(summary.totals)) : 1;
  const dateLabel = new Date(window.from.getTime() + 12 * 60 * 60_000).toLocaleDateString("en-NG", {
    timeZone: "Africa/Lagos",
    weekday: "short",
    day: "numeric",
    month: "short",
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-sm gap-0 p-0">
        <div className="border-b px-5 py-4">
          <p className="text-xs text-muted-foreground">Yesterday · {dateLabel}</p>
          <DialogTitle className="mt-1 text-lg font-semibold">Yesterday&apos;s money</DialogTitle>
          <DialogDescription className="sr-only">
            Income and spending for the Lagos day that just ended.
          </DialogDescription>
        </div>

        <div className="px-5 py-4">
          {day.isPending && (
            <p role="status" className="text-sm text-muted-foreground">
              Counting yesterday&apos;s money…
            </p>
          )}
          {day.isError && (
            <p role="alert" className="text-sm">
              Recap unavailable.{" "}
              <button type="button" className="underline" onClick={() => void day.refetch()}>
                Try again
              </button>
            </p>
          )}
          {summary && (
            <>
              <p className="text-sm text-muted-foreground">Net</p>
              <p
                className={`text-3xl font-bold ${summary.net >= 0 ? "text-emerald-600" : "text-red-600"}`}
                aria-live="polite"
              >
                {summary.net >= 0 ? "+" : "−"}
                {formatNaira(net)}
              </p>
              <dl className="mt-4 divide-y text-sm">
                {ROWS.map((row, index) => {
                  const amount = summary.totals[row.group];
                  const width = Math.round((amount / largest) * 100);
                  return (
                    <div
                      key={row.group}
                      className={`py-2.5 transition-all duration-500 ease-out motion-reduce:transition-none ${
                        grown ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"
                      }`}
                      style={{ transitionDelay: `${120 + index * 90}ms` }}
                    >
                      <div className="flex justify-between">
                        <dt>{row.label}</dt>
                        <dd
                          className={`font-medium ${row.positive ? "text-emerald-600" : "text-red-600"}`}
                        >
                          {row.positive ? "+" : "−"}
                          {formatNaira(amount)}
                        </dd>
                      </div>
                      <div
                        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"
                        aria-hidden="true"
                      >
                        <span
                          className={`block h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none ${
                            row.positive ? "bg-emerald-500" : "bg-red-500"
                          }`}
                          style={{
                            width: grown ? `${width}%` : "0%",
                            transitionDelay: `${220 + index * 90}ms`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </dl>
            </>
          )}
        </div>

        <div className="border-t px-5 py-3">
          <Button type="button" className="w-full" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
