import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { formatNaira, q } from "@/lib/game";
import {
  claimStallIncome,
  dismissStallSalesman,
  getMyStallIncome,
  getMyStallOverview,
  hireStallSalesman,
  stallSupplyErrorMessage,
  withdrawStallTakings,
} from "@/lib/stall-supply-service";
import { Button } from "@/components/ui/button";

const overviewKey = ["stallOverview"] as const;
const incomeKey = ["stallIncome"] as const;

// Number inputs are kept as typed digits so a cleared field stays empty instead of becoming 0.
const digitsOnly = (value: string) => value.replace(/\D/g, "").replace(/^0+/, "");
const isWholeNumber = (text: string) => /^[1-9]\d*$/.test(text);

export function StallManagerPanel() {
  const client = useQueryClient();
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [salesmanName, setSalesmanName] = useState("");

  const overview = useQuery({
    queryKey: overviewKey,
    queryFn: getMyStallOverview,
    refetchInterval: 30_000,
    retry: false,
  });
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: overviewKey }),
      client.invalidateQueries({ queryKey: q.wallet().queryKey }),
    ]);
  };
  const onError = (error: Error) => toast.error(stallSupplyErrorMessage(error));

  const withdraw = useMutation({
    mutationFn: (amountMinor: number) => withdrawStallTakings({ amountMinor }),
    onSuccess: async () => {
      toast.success("Takings moved to your wallet.");
      setWithdrawAmount("");
      await refresh();
    },
    onError,
  });
  const hire = useMutation({
    mutationFn: (name: string) => hireStallSalesman(name),
    onSuccess: async () => {
      toast.success("Salesman hired. Wages are 50,000 a week, paid from takings.");
      setSalesmanName("");
      await refresh();
    },
    onError,
  });
  const dismiss = useMutation({
    mutationFn: (id: string) => dismissStallSalesman(id),
    onSuccess: refresh,
    onError,
  });
  if (overview.isPending) return <p role="status">Loading your stall…</p>;
  if (overview.isError)
    return (
      <div role="alert" className="phone-card space-y-2 p-3">
        <p>Your stall could not load.</p>
        <Button size="sm" variant="outline" onClick={() => void overview.refetch()}>
          Retry stall
        </Button>
      </div>
    );
  if (!overview.data.hasStall)
    return <p className="phone-card p-3">Rent a stall to open your own shop.</p>;

  const stall = overview.data;
  const statusLine = stall.isOpen
    ? "Open for customers"
    : !stall.leaseActive
      ? "Closed: the lease is not current"
      : !stall.ownerOpen
        ? "Closed by you"
        : "Closed for the night, opens at 07:00";

  return (
    <section aria-label="Stall manager" className="space-y-3">
      <div className="phone-card space-y-2 p-3">
        <h3>{stall.name}</h3>
        <p>{statusLine}</p>
        <p>Closes at midnight and reopens at 07:00 Lagos time.</p>
        <StallIncomeCard />
        <p>
          Takings {formatNaira(stall.takingsMinor)} · Today {stall.salesToday.units} sold for{" "}
          {formatNaira(stall.salesToday.amountMinor)}
        </p>
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            withdraw.mutate(Number(withdrawAmount));
          }}
        >
          <label className="flex items-center gap-2">
            Withdraw{" "}
            <input
              aria-label="Amount to withdraw"
              type="text"
              inputMode="numeric"
              value={withdrawAmount}
              onChange={(event) => setWithdrawAmount(digitsOnly(event.target.value))}
            />
          </label>
          <Button
            type="submit"
            size="sm"
            disabled={
              withdraw.isPending ||
              !isWholeNumber(withdrawAmount) ||
              Number(withdrawAmount) > stall.takingsMinor
            }
          >
            {withdraw.isPending ? "Withdrawing…" : "Move to wallet"}
          </Button>
        </form>
      </div>

      <div className="phone-card space-y-2 p-3">
        <h4>Stock on your stall</h4>
        <p className="text-xs text-muted-foreground">
          To add, price or take off goods, use the Manage stock tab.
        </p>
        {stall.stock.length === 0 && <p>Nothing is on your stall yet.</p>}
        {stall.stock.map((line) => (
          <p key={line.itemId}>
            {line.name} · {line.quantity} at {formatNaira(line.priceMinor)}
          </p>
        ))}
      </div>

      <div className="phone-card space-y-2 p-3">
        <h4>Salesmen</h4>
        <p>
          Up to two salesmen. Each costs 50,000 a week, paid from takings even when nothing sells.
        </p>
        {stall.salesmen.length === 0 && <p>No salesmen yet.</p>}
        {stall.salesmen.map((man) => (
          <div key={man.id} className="flex items-center gap-2">
            <p>
              {man.name} · {man.active ? "working" : "paused until arrears are paid"}
              {man.arrearsMinor > 0 && ` · owes ${formatNaira(man.arrearsMinor)}`}
            </p>
            <Button
              size="sm"
              variant="outline"
              disabled={dismiss.isPending || man.arrearsMinor > 0}
              onClick={() => dismiss.mutate(man.id)}
            >
              Let go
            </Button>
          </div>
        ))}
        {stall.salesmen.length < 2 && (
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              hire.mutate(salesmanName.trim());
            }}
          >
            <label>
              Name{" "}
              <input
                aria-label="Salesman name"
                value={salesmanName}
                onChange={(event) => setSalesmanName(event.target.value)}
              />
            </label>
            <Button
              type="submit"
              size="sm"
              disabled={hire.isPending || salesmanName.trim().length < 2}
            >
              {hire.isPending ? "Hiring…" : "Hire salesman"}
            </Button>
          </form>
        )}
      </div>
    </section>
  );
}

/** Passive income from keeping the stall open. Claims pay straight into the wallet. */
function StallIncomeCard() {
  const client = useQueryClient();
  const income = useQuery({
    queryKey: incomeKey,
    queryFn: getMyStallIncome,
    refetchInterval: 30_000,
    retry: false,
  });
  const claim = useMutation({
    // A fresh ID per click; a retried call with the same ID is answered from the stored receipt.
    mutationFn: () => claimStallIncome(crypto.randomUUID()),
    onSuccess: async (result) => {
      toast.success(
        result.duplicate
          ? "That income was already paid into your wallet."
          : `${formatNaira(result.amount)} paid into your wallet.`,
      );
      await Promise.all([
        client.invalidateQueries({ queryKey: incomeKey }),
        client.invalidateQueries({ queryKey: q.wallet().queryKey }),
      ]);
    },
    onError: (error: Error) => toast.error(stallSupplyErrorMessage(error)),
  });

  if (income.isPending) return <p role="status">Loading stall income…</p>;
  if (income.isError)
    return (
      <div role="alert" className="space-y-2">
        <p>Stall income could not load.</p>
        <Button size="sm" variant="outline" onClick={() => void income.refetch()}>
          Retry income
        </Button>
      </div>
    );

  const data = income.data;
  const canClaim = data.claimable > 0 && !claim.isPending;

  return (
    <section aria-label="Stall income" className="space-y-2 rounded-lg border p-3">
      <div>
        <strong className="text-sm">Stall income</strong>
        <p className="text-xs text-muted-foreground">
          Earns {formatNaira(data.ratePerHour)} an hour while your stall is open, up to{" "}
          {formatNaira(data.dailyCap)} a day. Income is paid into your wallet when you claim it.
        </p>
      </div>
      <p className="text-sm">
        Ready to claim <strong>{formatNaira(data.claimable)}</strong>
      </p>
      <p className="text-xs text-muted-foreground">
        Today {formatNaira(data.todayEarned)} earned · {formatNaira(data.todayPaid)} already paid
        {data.isOpen ? "" : " · Your stall is closed, so no income is building up"}
      </p>
      {data.lastReceipt && (
        <p className="text-xs text-muted-foreground">
          Last claim: {formatNaira(data.lastReceipt.amount)}
          {data.lastReceipt.claimedAt &&
            ` on ${new Date(data.lastReceipt.claimedAt).toLocaleString("en-NG")}`}
        </p>
      )}
      <Button size="sm" disabled={!canClaim} onClick={() => claim.mutate()}>
        {claim.isPending ? "Claiming…" : "Claim income"}
      </Button>
    </section>
  );
}
