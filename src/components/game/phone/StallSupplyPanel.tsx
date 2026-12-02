import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { formatNaira, q, rpc } from "@/lib/game";
import { STALL_CATEGORY_OPTIONS, type StallCategory } from "@/lib/market-stall-service";
import {
  allowedTravelModes,
  TRAVEL_MODES,
  TRAVEL_MODE_DETAILS,
  type TravelMode,
} from "@/lib/transport-service";
import { useOwnsCar } from "@/hooks/use-owns-car";
import { getMyStallOverview } from "@/lib/stall-supply-service";
import {
  BULK_MAXIMUM,
  BULK_MINIMUM,
  INDIVIDUAL_MAXIMUM,
  buyStallSupply,
  getMyMarketStock,
  listStallSuppliers,
  stallSupplyErrorMessage,
  supplyTotal,
  type SupplyMode,
  type StallSupplier,
  type SupplierGood,
} from "@/lib/stall-supply-service";

// Quantity is kept as typed text so a cleared field stays empty instead of turning into 0.
type Choice = { mode: SupplyMode; quantity: string };

const suppliersKey = ["stallSuppliers"] as const;
const marketStockKey = ["marketStock"] as const;
const overviewKey = ["stallOverview"] as const;

/** The player's depots for their stall category. Falls back to every depot when none sells that category. */
async function loadDepots(category: StallCategory | null) {
  if (!category) return { depots: await listStallSuppliers(null), matched: null };
  const matched = await listStallSuppliers(category);
  if (matched.length > 0) return { depots: matched, matched: true };
  return { depots: await listStallSuppliers(null), matched: false };
}

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" });

function rangeFor(mode: SupplyMode) {
  return mode === "bulk"
    ? { min: BULK_MINIMUM, max: BULK_MAXIMUM }
    : { min: 1, max: INDIVIDUAL_MAXIMUM };
}

export function StallSupplyPanel() {
  const client = useQueryClient();
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [travelMode, setTravelMode] = useState<TravelMode>("danfo");
  const { data: character } = useQuery(q.character());
  const { data: ownsCar = false } = useOwnsCar(character?.id);
  const overview = useQuery({
    queryKey: overviewKey,
    queryFn: getMyStallOverview,
    retry: false,
  });
  const stallCategory = overview.data?.hasStall ? (overview.data.category as StallCategory) : null;
  const stallLabel = STALL_CATEGORY_OPTIONS.find((option) => option.id === stallCategory)?.label;
  const suppliers = useQuery({
    queryKey: [...suppliersKey, stallCategory ?? "all"],
    queryFn: () => loadDepots(stallCategory),
    enabled: !overview.isPending,
    refetchInterval: 60_000,
    retry: false,
  });
  const travel = useMutation({
    mutationFn: ({ locationId, mode }: { locationId: string; mode: TravelMode }) =>
      rpc.travelToLocation({ locationId, mode }),
    onSuccess: async (result) => {
      toast.success(`You are at ${result.location}. The trip cost ${formatNaira(result.fare)}.`);
      await Promise.all([
        client.invalidateQueries({ queryKey: suppliersKey }),
        client.invalidateQueries({ queryKey: q.character().queryKey }),
      ]);
    },
    onError: (error: Error) => toast.error(error.message || "You could not travel there."),
  });
  const market = useQuery({
    queryKey: marketStockKey,
    queryFn: getMyMarketStock,
    refetchInterval: 30_000,
    retry: false,
  });

  const buy = useMutation({
    mutationFn: buyStallSupply,
    onSuccess: async (receipt) => {
      toast.success(
        receipt.mode === "bulk"
          ? `Bulk order for ${receipt.quantity} × ${receipt.item} is on the van. It arrives in a few hours.`
          : `Bought ${receipt.quantity} × ${receipt.item}. It is in your inventory.`,
      );
      await Promise.all([
        client.invalidateQueries({ queryKey: suppliersKey }),
        client.invalidateQueries({ queryKey: marketStockKey }),
        client.invalidateQueries({ queryKey: q.wallet().queryKey }),
        client.invalidateQueries({ queryKey: q.inventory().queryKey }),
      ]);
    },
    onError: (error: Error) => toast.error(stallSupplyErrorMessage(error)),
  });

  const choiceFor = (supplier: StallSupplier, good: SupplierGood): Choice =>
    choices[`${supplier.id}:${good.itemId}`] ?? { mode: "individual", quantity: "1" };

  const setChoice = (key: string, next: Partial<Choice>, current: Choice) =>
    setChoices((prev) => ({ ...prev, [key]: { ...current, ...next } }));

  if (suppliers.isPending) return <p role="status">Loading depots…</p>;
  if (suppliers.isError)
    return (
      <div role="alert" className="phone-card space-y-2 p-3">
        <p>Depots could not load.</p>
        <button type="button" onClick={() => void suppliers.refetch()}>
          Retry suppliers
        </button>
      </div>
    );

  return (
    <section aria-label="Stock suppliers" className="space-y-3">
      <div>
        <h3>Buy stock from depots</h3>
        <p className="text-xs text-muted-foreground">
          {suppliers.data.matched === true && stallLabel && `Depots that sell ${stallLabel}.`}
          {suppliers.data.matched === false &&
            stallLabel &&
            `No depot sells ${stallLabel} yet. Showing every depot.`}
          {suppliers.data.matched === null && "Every depot in town."}
        </p>
      </div>
      <label className="flex items-center gap-2 text-xs">
        Travel by{" "}
        <select
          aria-label="Travel mode to depot"
          value={travelMode}
          onChange={(event) => setTravelMode(event.target.value as TravelMode)}
        >
          {allowedTravelModes(TRAVEL_MODES, ownsCar).map((mode) => (
            <option key={mode} value={mode}>
              {TRAVEL_MODE_DETAILS[mode].label}
            </option>
          ))}
        </select>
      </label>
      {suppliers.data.depots.length === 0 && <p>No depots are trading right now.</p>}

      {suppliers.data.depots.map((supplier) => (
        <div key={supplier.id} className="phone-card space-y-2 p-3">
          <p>
            <strong>{supplier.name}</strong>
            <span>
              {" "}
              · {supplier.isOpen ? "Open" : "Closed"} ·{" "}
              {supplier.atLocation ? "You are here" : "Travel here to buy"}
            </span>
          </p>
          {!supplier.atLocation && (
            <button
              type="button"
              disabled={travel.isPending}
              onClick={() => travel.mutate({ locationId: supplier.locationId, mode: travelMode })}
            >
              {travel.isPending ? "Travelling…" : `Travel to ${supplier.name}`}
            </button>
          )}
          {supplier.goods.map((good) => {
            const key = `${supplier.id}:${good.itemId}`;
            const choice = choiceFor(supplier, good);
            const range = rangeFor(choice.mode);
            const unit = choice.mode === "bulk" ? good.bulkPrice : good.retailPrice;
            const quantity = Number(choice.quantity);
            const priced = supplyTotal(choice.mode, unit, quantity);
            const valid =
              /^[1-9]\d*$/.test(choice.quantity) &&
              quantity >= range.min &&
              quantity <= Math.min(range.max, good.stock) &&
              (choice.mode === "bulk" || good.stackable || quantity === 1);
            const canBuy = supplier.isOpen && supplier.atLocation && valid && !buy.isPending;

            return (
              <div key={key} className="space-y-1">
                <p>
                  {good.name} · retail {formatNaira(good.retailPrice)} · bulk{" "}
                  {formatNaira(good.bulkPrice)} · {good.stock} in stock
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <label>
                    Mode{" "}
                    <select
                      aria-label={`Buying mode for ${good.name}`}
                      value={choice.mode}
                      onChange={(event) => {
                        const mode = event.target.value as SupplyMode;
                        setChoice(key, { mode, quantity: String(rangeFor(mode).min) }, choice);
                      }}
                    >
                      <option value="individual">Individual</option>
                      <option value="bulk">Bulk (30+)</option>
                    </select>
                  </label>{" "}
                  <label>
                    Quantity{" "}
                    <input
                      aria-label={`Quantity of ${good.name}`}
                      type="number"
                      min={range.min}
                      max={Math.min(range.max, good.stock)}
                      inputMode="numeric"
                      value={choice.quantity}
                      onChange={(event) =>
                        setChoice(
                          key,
                          {
                            // Digits only, and no leading zeros, so "0100" can never appear.
                            quantity: event.target.value.replace(/\D/g, "").replace(/^0+/, ""),
                          },
                          choice,
                        )
                      }
                    />
                  </label>
                </div>
                {choice.mode === "bulk" && (
                  <p>
                    Bulk orders start at {BULK_MINIMUM} pieces. A 5% delivery fee applies, and the
                    van arrives in 3 to 5 hours.
                  </p>
                )}
                <p>
                  Total {formatNaira(priced.total)}
                  {priced.fee > 0 && ` (includes ${formatNaira(priced.fee)} delivery)`}
                </p>
                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() =>
                    buy.mutate({
                      supplierId: supplier.id,
                      itemId: good.itemId,
                      mode: choice.mode,
                      quantity,
                    })
                  }
                >
                  {buy.isPending
                    ? "Buying…"
                    : choice.mode === "bulk"
                      ? "Buy in bulk"
                      : "Buy individually"}
                </button>
              </div>
            );
          })}
        </div>
      ))}

      <div className="phone-card space-y-2 p-3">
        <h4>Market stock</h4>
        {market.isPending && <p role="status">Loading market stock…</p>}
        {market.isError && (
          <button type="button" onClick={() => void market.refetch()}>
            Retry market stock
          </button>
        )}
        {market.data && market.data.stock.length === 0 && market.data.inTransit.length === 0 && (
          <p>No bulk stock yet. Bulk orders appear here when the van delivers them.</p>
        )}
        {market.data?.stock.map((line) => (
          <p key={line.itemId}>
            {line.name} · {line.quantity} pieces
          </p>
        ))}
        {market.data?.inTransit.map((order) => (
          <p key={order.orderId}>
            On the van: {order.quantity} × {order.name}, arriving about {time(order.arriveAt)}
          </p>
        ))}
      </div>
    </section>
  );
}
