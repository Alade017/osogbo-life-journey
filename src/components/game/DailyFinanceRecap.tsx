import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ReceiptText } from "lucide-react";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  fetchTodayFinance,
  lagosDayStart,
  summarizeDay,
  type FinanceGroup,
} from "@/lib/daily-finance";
import { formatNaira } from "@/lib/game";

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

export function DailyFinanceRecap() {
  const [open, setOpen] = useState(false);
  const day = lagosDayStart(new Date()).toISOString();
  const today = useQuery({
    queryKey: ["dailyFinance", day],
    queryFn: () => fetchTodayFinance(),
    enabled: open,
    staleTime: 0,
    retry: false,
  });
  const summary = today.data ? summarizeDay(today.data) : null;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="hd-icon-button"
          aria-label="Daily finance recap"
          title="Daily finance recap"
        >
          <ReceiptText className="h-4 w-4" aria-hidden="true" />
        </button>
      </DialogTrigger>
      <DialogContent className="daily-finance-dialog">
        <DialogTitle>Daily finance recap</DialogTitle>
        <DialogDescription>Today&apos;s income and spending (Lagos time).</DialogDescription>
        {today.isPending && <p role="status">Loading today&apos;s money…</p>}
        {today.isError && (
          <p role="alert">
            Recap unavailable.{" "}
            <button type="button" onClick={() => void today.refetch()}>
              Try again
            </button>
          </p>
        )}
        {summary && (
          <>
            <table className="daily-finance-table">
              <thead>
                <tr>
                  <th scope="col">Category</th>
                  <th scope="col">Common in-game sources</th>
                  <th scope="col">Cash flow impact</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row) => (
                  <tr key={row.group}>
                    <th scope="row">{row.label}</th>
                    <td>{row.sources}</td>
                    <td>
                      <span className={row.positive ? "daily-finance-in" : "daily-finance-out"}>
                        {row.positive ? "+" : "−"}
                        {formatNaira(summary.totals[row.group])}
                      </span>
                      <small>{row.positive ? "Positive" : "Negative"}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="daily-finance-net" aria-live="polite">
              Net today:{" "}
              <strong className={summary.net >= 0 ? "daily-finance-in" : "daily-finance-out"}>
                {summary.net >= 0 ? "+" : "−"}
                {formatNaira(Math.abs(summary.net))}
              </strong>
            </p>
          </>
        )}
        <nav className="daily-finance-actions" aria-label="Money actions">
          <Link to="/jobs" onClick={() => setOpen(false)}>
            Find work
          </Link>
          <Link to="/wallet" onClick={() => setOpen(false)}>
            Open wallet
          </Link>
          <Link to="/map" onClick={() => setOpen(false)}>
            Plan a trip
          </Link>
        </nav>
      </DialogContent>
    </Dialog>
  );
}
