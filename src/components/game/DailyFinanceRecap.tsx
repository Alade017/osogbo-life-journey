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
                {formatNaira(Math.abs(summary.net))}
              </p>
              <dl className="mt-4 divide-y text-sm">
                {ROWS.map((row) => (
                  <div key={row.group} className="flex justify-between py-2.5">
                    <dt>{row.label}</dt>
                    <dd
                      className={`font-medium ${row.positive ? "text-emerald-600" : "text-red-600"}`}
                    >
                      {row.positive ? "+" : "−"}
                      {formatNaira(summary.totals[row.group])}
                    </dd>
                  </div>
                ))}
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
