import { HARDWARE_DEPOT_SLUG } from "@/game/hardware-depot";
import { FISH_DEPOT_SLUG, FISH_MARKET_LOCATION } from "@/game/fish-depot";
import { ELECTRONICS_DEPOT_SLUG } from "@/game/electronics-depot";
import { DRINKS_DEPOT_SLUG } from "@/game/drinks-depot";
import { Link } from "@tanstack/react-router";
import { FABRIC_MILL_SLUG } from "@/game/fabric-mill";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
  buyStallSupply,
  listStallSuppliers,
  stallSupplyErrorMessage,
  supplyTotal,
  type StallSupplier,
  type SupplierGood,
} from "@/lib/stall-supply-service";

// Quantity is kept as typed text so a cleared field stays empty instead of turning into 0.
const suppliersKey = ["stallSuppliers"] as const;
const overviewKey = ["stallOverview"] as const;
const marketStockKey = ["marketStock"] as const;

/** The player's depots for their stall category. Falls back to every depot when none sells that category. */
async function loadDepots(category: StallCategory | null) {
  if (!category) return { depots: await listStallSuppliers(null), matched: null };
  const matched = await listStallSuppliers(category);
  if (matched.length > 0) return { depots: matched, matched: true };
  return { depots: await listStallSuppliers(null), matched: false };
}

const venueLabels: Record<string, string> = {
  [HARDWARE_DEPOT_SLUG]: "Enter household and hardware depot",
  [FISH_DEPOT_SLUG]: "Enter Fish Market courtyard",
  [DRINKS_DEPOT_SLUG]: "Enter drinks depot",
  [FABRIC_MILL_SLUG]: "Enter fabric mill",
  [ELECTRONICS_DEPOT_SLUG]: "Enter electronics depot",
};

export function StallSupplyPanel({ supplierSlug }: { supplierSlug?: string } = {}) {
  const client = useQueryClient();
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [travelMode, setTravelMode] = useState<TravelMode>("danfo");
  const { data: character } = useQuery(q.character());
  const { data: ownsCar = false } = useOwnsCar(character?.id);
  const overview = useQuery({
    queryKey: overviewKey,
    queryFn: getMyStallOverview,
    enabled: !supplierSlug,
    retry: false,
  });
  const stallCategory = overview.data?.hasStall ? (overview.data.category as StallCategory) : null;
  const stallLabel = STALL_CATEGORY_OPTIONS.find((option) => option.id === stallCategory)?.label;
  const suppliers = useQuery({
    queryKey: [...suppliersKey, supplierSlug ? "all" : (stallCategory ?? "all")],
    queryFn: () => loadDepots(supplierSlug ? null : stallCategory),
    enabled: Boolean(supplierSlug) || !overview.isPending,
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

  const buy = useMutation({
    mutationFn: buyStallSupply,
    onSuccess: async (receipt) => {
      toast.success(
        `Bulk order for ${receipt.quantity} × ${receipt.item} is on the van. It arrives in a few hours and shows under Manage stock.`,
      );
      await Promise.all([
        client.invalidateQueries({ queryKey: suppliersKey }),
        client.invalidateQueries({ queryKey: marketStockKey }),
        client.invalidateQueries({ queryKey: q.wallet().queryKey }),
      ]);
    },
    onError: (error: Error) => toast.error(stallSupplyErrorMessage(error)),
  });

  if (suppliers.isPending) return <p role="status">Loading depots…</p>;
  if (suppliers.isError)
    return (
      <div role="alert" className="phone-card space-y-2 p-3">
        <p>Depots could not load.</p>
        <Button size="sm" variant="outline" onClick={() => void suppliers.refetch()}>
          Retry depots
        </Button>
      </div>
    );

  const depots = supplierSlug
    ? suppliers.data.depots.filter((supplier) => supplier.slug === supplierSlug)
    : suppliers.data.depots;

  return (
    <section aria-label="Stock suppliers" className="space-y-3">
      <div className="space-y-1">
        <h3 className="text-sm font-bold">Order bulk stock from a depot</h3>
        <p className="text-xs text-muted-foreground">
          Depots sell in bulk only: {BULK_MINIMUM} to {BULK_MAXIMUM} pieces per order, with a 5%
          delivery fee. The van arrives in 3 to 5 hours. Delivered stock appears under Manage stock.
        </p>
        {!supplierSlug && (
          <p className="text-xs text-muted-foreground">
            {suppliers.data.matched === true && stallLabel && `Depots that sell ${stallLabel}.`}
            {suppliers.data.matched === false &&
              stallLabel &&
              `No depot sells ${stallLabel} yet. Showing every depot.`}
            {suppliers.data.matched === null && "Every depot in town."}
          </p>
        )}
      </div>
      {(!supplierSlug || depots.some((supplier) => !supplier.atLocation)) && (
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
      )}
      {depots.length === 0 && (
        <div className="market-empty" role="status">
          <strong>
            {supplierSlug
              ? "This depot’s bulk stock is unavailable"
              : "No depots are trading right now"}
          </strong>
          <p>Depots open at set hours. Check back later, or try another travel option.</p>
        </div>
      )}

      {depots.map((supplier) => (
        <DepotCard
          key={supplier.id}
          supplier={supplier}
          venueLabel={!supplierSlug && supplier.atLocation ? venueLabels[supplier.slug] : undefined}
          quantities={quantities}
          setQuantity={(key, value) => setQuantities((prev) => ({ ...prev, [key]: value }))}
          onTravel={() => travel.mutate({ locationId: supplier.locationId, mode: travelMode })}
          travelPending={travel.isPending}
          onOrder={(good, quantity) =>
            buy.mutate({ supplierId: supplier.id, itemId: good.itemId, quantity })
          }
          orderPending={buy.isPending}
        />
      ))}
    </section>
  );
}

function DepotCard({
  supplier,
  venueLabel,
  quantities,
  setQuantity,
  onTravel,
  travelPending,
  onOrder,
  orderPending,
}: {
  supplier: StallSupplier;
  venueLabel: string | undefined;
  quantities: Record<string, string>;
  setQuantity: (key: string, value: string) => void;
  onTravel: () => void;
  travelPending: boolean;
  onOrder: (good: SupplierGood, quantity: number) => void;
  orderPending: boolean;
}) {
  return (
    <article className="phone-card space-y-3 p-3">
      <div>
        <strong className="text-sm">{supplier.name}</strong>
        <p className="text-xs text-muted-foreground">
          {supplier.isOpen ? "Open" : "Closed"} ·{" "}
          {supplier.atLocation ? "You are here" : "Travel here to order"}
        </p>
      </div>
      {venueLabel && (
        <Button asChild size="sm" variant="outline">
          <Link
            to="/location/$slug"
            params={{
              slug: supplier.slug === FISH_DEPOT_SLUG ? FISH_MARKET_LOCATION : supplier.slug,
            }}
          >
            {venueLabel}
          </Link>
        </Button>
      )}
      {!supplier.atLocation && (
        <Button size="sm" variant="outline" disabled={travelPending} onClick={onTravel}>
          {travelPending ? "Travelling…" : `Travel to ${supplier.name}`}
        </Button>
      )}
      {supplier.goods.length === 0 && (
        <div className="market-empty" role="status">
          <strong>Out of stock</strong>
          <p>This depot has nothing to sell right now. It restocks every morning.</p>
        </div>
      )}
      {supplier.goods.map((good) => {
        const key = `${supplier.id}:${good.itemId}`;
        const text = quantities[key] ?? String(BULK_MINIMUM);
        const quantity = Number(text);
        const priced = supplyTotal(good.bulkPrice, quantity);
        const valid =
          /^[1-9]\d*$/.test(text) &&
          quantity >= BULK_MINIMUM &&
          quantity <= Math.min(BULK_MAXIMUM, good.stock);
        const canOrder = supplier.isOpen && supplier.atLocation && valid && !orderPending;

        return (
          <div key={key} className="space-y-2 rounded-lg border p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <strong className="text-sm">{good.name}</strong>
                <p className="text-xs text-muted-foreground">
                  {formatNaira(good.bulkPrice)} a piece · {good.stock} left at this depot
                </p>
              </div>
            </div>
            <label className="block text-xs font-semibold">
              Pieces to order ({BULK_MINIMUM} to {BULK_MAXIMUM})
              <input
                aria-label={`Pieces of ${good.name} to order`}
                type="text"
                inputMode="numeric"
                className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={text}
                onChange={(event) =>
                  setQuantity(
                    key,
                    // Digits only, and no leading zeros, so "0100" can never appear.
                    event.target.value.replace(/\D/g, "").replace(/^0+/, ""),
                  )
                }
              />
            </label>
            <p className="text-xs">
              Total {formatNaira(priced.total)}
              {priced.fee > 0 && ` (includes ${formatNaira(priced.fee)} delivery fee)`}
            </p>
            <Button size="sm" disabled={!canOrder} onClick={() => onOrder(good, quantity)}>
              {orderPending ? "Ordering…" : "Order bulk stock"}
            </Button>
          </div>
        );
      })}
    </article>
  );
}
