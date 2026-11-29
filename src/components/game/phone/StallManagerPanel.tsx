import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { formatNaira, q } from "@/lib/game";
import {
  dismissStallSalesman,
  getMyMarketStock,
  getMyStallOverview,
  hireStallSalesman,
  stallSupplyErrorMessage,
  stockStallFromMarket,
  withdrawStallTakings,
} from "@/lib/stall-supply-service";

const overviewKey = ["stallOverview"] as const;
const marketStockKey = ["marketStock"] as const;

// Number inputs are kept as typed digits so a cleared field stays empty instead of becoming 0.
const digitsOnly = (value: string) => value.replace(/\D/g, "").replace(/^0+/, "");
const isWholeNumber = (text: string) => /^[1-9]\d*$/.test(text);

export function StallManagerPanel() {
  const client = useQueryClient();
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [salesmanName, setSalesmanName] = useState("");
  const [stockItem, setStockItem] = useState("");
  const [stockQuantity, setStockQuantity] = useState("1");
  const [stockPrice, setStockPrice] = useState("");

  const overview = useQuery({
    queryKey: overviewKey,
    queryFn: getMyStallOverview,
    refetchInterval: 30_000,
    retry: false,
  });
  const market = useQuery({
    queryKey: marketStockKey,
    queryFn: getMyMarketStock,
    retry: false,
  });

  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: overviewKey }),
      client.invalidateQueries({ queryKey: marketStockKey }),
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
  const stock = useMutation({
    mutationFn: stockStallFromMarket,
    onSuccess: async () => {
      toast.success("Stock is on your stall.");
      await refresh();
    },
    onError,
  });

  if (overview.isPending) return <p role="status">Loading your stall…</p>;
  if (overview.isError)
    return (
      <div role="alert" className="phone-card space-y-2 p-3">
        <p>Your stall could not load.</p>
        <button type="button" onClick={() => void overview.refetch()}>
          Retry stall
        </button>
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
          <button
            type="submit"
            disabled={
              withdraw.isPending ||
              !isWholeNumber(withdrawAmount) ||
              Number(withdrawAmount) > stall.takingsMinor
            }
          >
            {withdraw.isPending ? "Withdrawing…" : "Move to wallet"}
          </button>
        </form>
      </div>

      <div className="phone-card space-y-2 p-3">
        <h4>Stock on your stall</h4>
        {stall.stock.length === 0 && <p>Nothing is on your stall yet.</p>}
        {stall.stock.map((line) => (
          <p key={line.itemId}>
            {line.name} · {line.quantity} at {formatNaira(line.priceMinor)}
          </p>
        ))}
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            stock.mutate({
              itemId: stockItem,
              quantity: Number(stockQuantity),
              priceMinor: Number(stockPrice),
            });
          }}
        >
          <label>
            Item from market stock{" "}
            <select
              aria-label="Item from market stock"
              value={stockItem}
              onChange={(event) => setStockItem(event.target.value)}
            >
              <option value="">Choose an item</option>
              {market.data?.stock.map((line) => (
                <option key={line.itemId} value={line.itemId}>
                  {line.name} ({line.quantity} available)
                </option>
              ))}
            </select>
          </label>
          <label>
            Quantity{" "}
            <input
              aria-label="Quantity to stock"
              type="text"
              inputMode="numeric"
              value={stockQuantity}
              onChange={(event) => setStockQuantity(digitsOnly(event.target.value))}
            />
          </label>
          <label>
            Price{" "}
            <input
              aria-label="Price per piece"
              type="text"
              inputMode="numeric"
              value={stockPrice}
              onChange={(event) => setStockPrice(digitsOnly(event.target.value))}
            />
          </label>
          <p>Price must be between 1 and 5 times the item's buy price.</p>
          <button
            type="submit"
            disabled={
              stock.isPending ||
              !stockItem ||
              !isWholeNumber(stockQuantity) ||
              Number(stockQuantity) > 999 ||
              !isWholeNumber(stockPrice)
            }
          >
            {stock.isPending ? "Stocking…" : "Put on stall"}
          </button>
        </form>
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
            <button
              type="button"
              disabled={dismiss.isPending || man.arrearsMinor > 0}
              onClick={() => dismiss.mutate(man.id)}
            >
              Let go
            </button>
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
            <button type="submit" disabled={hire.isPending || salesmanName.trim().length < 2}>
              {hire.isPending ? "Hiring…" : "Hire salesman"}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
