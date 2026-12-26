import { useId, useRef, useState, useSyncExternalStore } from "react";
import { onlineManager, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Minus, Plus, Search, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useWorldClock } from "@/hooks/use-world-clock";
import { purchaseTotal, shopIsOpen } from "@/lib/economy-service";
import { isDiningItem } from "@/lib/food-venue";
import { formatNaira, q, rpc, useGameAction } from "@/lib/game";
import { getItemArt } from "@/lib/item-art";
import { EmptyState, LoadingState } from "./ui";

type Offer = NonNullable<
  Awaited<ReturnType<NonNullable<ReturnType<typeof q.shopItems>["queryFn"]>>>
>[number];
type Purchase = { shopItemId: string; quantity: number; requestId: string };
/** A shopkeeper quote from haggle_shop_item. A 0% quote means the shopkeeper refused. */
type HaggleQuote = { discountPct: number; unitPrice: number; expiresAt: number };

function clockTime(ms: number) {
  return new Date(ms).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" });
}

const subscribeOnline = (notify: () => void) => onlineManager.subscribe(notify);
const readOnline = () => onlineManager.isOnline();
const serverOnline = () => true;

function hours(hour: number) {
  return `${String(hour).padStart(2, "0")}:00`;
}

function ProductCard({
  offer,
  owned,
  cash,
  open,
  checkingHours,
  pending,
  busy,
  quote,
  haggling,
  onBuy,
  onHaggle,
}: {
  offer: Offer;
  owned: number | undefined;
  cash: number | undefined;
  open: boolean;
  quote: HaggleQuote | undefined;
  haggling: boolean;
  onHaggle: (id: string) => void;
  checkingHours: boolean;
  pending: boolean;
  busy: boolean;
  onBuy: (id: string, quantity: number) => void;
}) {
  const uid = useId();
  const [draft, setDraft] = useState<string>();
  const { item, shop } = offer;
  if (!item || !shop) return null;
  const minimum = offer.minimum_quantity ?? 1;
  const capacity = Math.max(0, item.max_stack - (owned ?? 0));
  const max = Math.min(99, capacity, item.stackable ? item.max_stack : 1, offer.stock ?? 99);
  const quantity = draft === undefined ? minimum : Number(draft);
  const canChoose = max >= minimum && (max > minimum || quantity !== minimum);
  const listPrice = offer.buy_price ?? item.buy_price ?? 0;
  const liveQuote = quote && quote.expiresAt > Date.now() ? quote : null;
  const price = liveQuote && liveQuote.discountPct > 0 ? liveQuote.unitPrice : listPrice;
  const total = purchaseTotal(price, quantity, cash ?? 0);
  const issue = !open
    ? checkingHours && shop.is_open
      ? "Shop hours haven’t loaded."
      : shop.is_open
        ? `Shop closed · opens at ${hours(shop.opening_hour)}.`
        : "This shop is closed."
    : price <= 0
      ? "This item is unavailable for purchase."
      : offer.stock === 0
        ? "Sold out."
        : owned === undefined || cash === undefined
          ? "Wallet and inventory must load before you can buy."
          : capacity < minimum
            ? "There is not enough space in your bag."
            : max < minimum
              ? "Not enough stock for the minimum order."
              : !Number.isSafeInteger(quantity) || quantity < minimum || quantity > max
                ? minimum === max
                  ? `Choose ${minimum}.`
                  : `Choose a whole quantity from ${minimum} to ${max}.`
                : total.error;
  const art = getItemArt(item.slug);
  const step = (direction: number) => {
    const current = Number.isSafeInteger(quantity) ? quantity : minimum;
    setDraft(String(Math.min(max, Math.max(minimum, current + direction))));
  };
  return (
    <li className="min-w-0 rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted">
          {art ? (
            <img src={art} alt="" loading="lazy" className="size-full object-contain" />
          ) : (
            <ShoppingBag aria-hidden="true" className="size-5 text-primary" />
          )}
        </span>
        <div className="min-w-0">
          <h3 className="break-words font-semibold">{item.name}</h3>
          <p className="text-xs text-muted-foreground">{shop.name}</p>
          {item.description && (
            <p className="mt-1 break-words text-sm text-muted-foreground">{item.description}</p>
          )}
        </div>
      </div>
      <p className="mt-3 text-sm font-semibold">
        {formatNaira(price)} each
        {liveQuote && liveQuote.discountPct > 0 && (
          <span className="ml-2 text-xs font-normal text-muted-foreground line-through">
            {formatNaira(listPrice)}
          </span>
        )}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {liveQuote ? (
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {liveQuote.discountPct > 0
              ? `Shopkeeper agreed ${liveQuote.discountPct}% off until ${clockTime(liveQuote.expiresAt)}.`
              : `Shopkeeper won't budge until ${clockTime(liveQuote.expiresAt)}.`}
          </p>
        ) : null}
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!open || busy || haggling || !!liveQuote}
          aria-label={`Haggle for ${item.name}`}
          onClick={() => onHaggle(offer.id)}
        >
          {haggling ? "Haggling…" : liveQuote ? "Quote agreed" : "Haggle"}
        </Button>
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {offer.stock === null ? "Available" : `${offer.stock} in stock`}
        {minimum > 1 ? ` · Minimum ${minimum}` : ""}
      </p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-2 border-t border-border/60 pt-3">
        {canChoose && (
          <div className="space-y-1">
            <label className="block text-xs" htmlFor={uid}>
              Quantity <span className="sr-only">for {item.name}</span>
            </label>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label={`Decrease ${item.name} quantity`}
                disabled={!open || busy || quantity <= minimum}
                onClick={() => step(-1)}
              >
                <Minus aria-hidden="true" />
              </Button>
              <input
                id={uid}
                type="number"
                inputMode="numeric"
                min={minimum}
                max={max}
                step={1}
                disabled={!open || busy}
                value={draft ?? minimum}
                aria-describedby={issue ? `${uid}-issue` : undefined}
                onChange={(event) => setDraft(event.target.value)}
                className="h-11 w-14 rounded-lg border border-border bg-background px-2 text-center text-sm tabular-nums"
              />
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label={`Increase ${item.name} quantity`}
                disabled={!open || busy || quantity >= max}
                onClick={() => step(1)}
              >
                <Plus aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          <span className="text-sm tabular-nums">
            Total <strong>{total.total ? formatNaira(total.total) : "—"}</strong>
          </span>
          <Button
            type="button"
            size="sm"
            disabled={!!issue || busy}
            aria-label={pending ? `Buying ${item.name}` : `Buy ${item.name}`}
            aria-describedby={issue ? `${uid}-issue` : undefined}
            onClick={() => onBuy(offer.id, quantity)}
          >
            {pending ? "Buying…" : "Buy"}
          </Button>
        </div>
      </div>
      {issue && (
        <p className="mt-2 text-xs text-muted-foreground" id={`${uid}-issue`}>
          {issue}
        </p>
      )}
    </li>
  );
}

export function ShopCatalogue({
  shopSlug,
  foodOnly = false,
  compact = false,
}: {
  shopSlug?: string | null;
  foodOnly?: boolean;
  compact?: boolean;
}) {
  const uid = useId();
  const [search, setSearch] = useState("");
  const [store, setStore] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [transactionError, setTransactionError] = useState("");
  const inFlight = useRef(false);
  const online = useSyncExternalStore(subscribeOnline, readOnline, serverOnline);
  const character = useQuery(q.character());
  const wallet = useQuery(q.wallet());
  const locations = useQuery(q.locations());
  const offers = useQuery(q.shopItems());
  const inventory = useQuery(q.inventory());
  const equipment = useQuery(q.equipment());
  const clock = useWorldClock();
  const hour = clock.data?.hour;
  const locationId = character.data?.current_location_id;
  const locationName = locations.data?.find((entry) => entry.id === locationId)?.name;
  const local = (offers.data ?? []).filter(
    (offer) =>
      !!locationId &&
      offer.shop?.location_id === locationId &&
      !!offer.item &&
      (shopSlug === undefined || offer.shop.slug === shopSlug) &&
      (!foodOnly || isDiningItem(offer.item)),
  );
  const stores = [...new Map(local.map(({ shop }) => [shop!.id, shop!.name])).entries()].sort(
    (a, b) => a[1].localeCompare(b[1]),
  );
  const selected = stores.some(([id]) => id === store) ? store : "";
  const term = search.trim().toLowerCase();
  const visible = local.filter(
    ({ shop, item }) =>
      (!selected || shop?.id === selected) &&
      (!term ||
        `${item?.name ?? ""} ${item?.description ?? ""} ${shop?.name ?? ""}`
          .toLowerCase()
          .includes(term)),
  );
  const owned = new Map(inventory.data?.map(({ item_id, quantity }) => [item_id, quantity]));
  const isOpen = (offer: Offer) =>
    !!offer.shop &&
    shopIsOpen(offer.shop.is_open, offer.shop.opening_hour, offer.shop.closing_hour, hour ?? -1);
  const equipped = new Set(equipment.data?.map(({ item_id }) => item_id));
  const sellable = (inventory.data ?? []).flatMap((entry) => {
    if (!entry.item?.sellable || entry.quantity < 1) return [];
    const match = local
      .filter(
        (offer) =>
          offer.item_id === entry.item_id &&
          isOpen(offer) &&
          (!selected || offer.shop?.id === selected),
      )
      .map((offer) => ({ offer, price: offer.sell_price ?? entry.item!.sell_price ?? 0 }))
      .filter(({ price }) => price > 0)
      .sort((a, b) => b.price - a.price)[0];
    return match ? [{ entry, ...match }] : [];
  });
  const purchase = useGameAction(rpc.purchaseShopItem, {
    onSuccess: () => toast.success("Purchase complete. Check your inventory."),
  });
  const haggle = useGameAction(rpc.haggleShopItem);
  const [quotes, setQuotes] = useState<Record<string, HaggleQuote>>({});
  const [hagglingId, setHagglingId] = useState<string | null>(null);
  const requestHaggle = async (id: string) => {
    if (hagglingId || !readOnline()) return;
    setHagglingId(id);
    setTransactionError("");
    try {
      const result = (await haggle.mutateAsync({
        shopItemId: id,
        requestId: crypto.randomUUID(),
      })) as { discount_pct: number; unit_price: number; expires_at: string };
      setQuotes((current) => ({
        ...current,
        [id]: {
          discountPct: result.discount_pct,
          unitPrice: result.unit_price,
          expiresAt: Date.parse(result.expires_at),
        },
      }));
    } catch (error) {
      setTransactionError(
        error instanceof Error ? error.message : "The shopkeeper would not talk right now.",
      );
    } finally {
      setHagglingId(null);
    }
  };
  const sale = useGameAction(rpc.sellInventoryItem, {
    onSuccess: () => toast.success("Item sold. Cash added to your wallet."),
  });
  const transact = async (id: string, run: () => Promise<unknown>) => {
    if (inFlight.current || !readOnline()) return;
    inFlight.current = true;
    setPendingId(id);
    setTransactionError("");
    try {
      await run();
    } catch (error) {
      setTransactionError(
        error instanceof Error ? error.message : "The transaction could not be completed.",
      );
    } finally {
      inFlight.current = false;
      setPendingId(null);
    }
  };

  if (character.isError || offers.isError) {
    return (
      <div className="space-y-2 rounded-xl border border-border p-3" role="alert">
        <p>The shop catalogue couldn’t load.</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            if (character.isError) void character.refetch();
            if (offers.isError) void offers.refetch();
          }}
        >
          Try again
        </Button>
      </div>
    );
  }
  if (character.isPending || offers.isPending) {
    return (
      <LoadingState
        title="Loading shops"
        detail="Checking the local catalogue…"
        queryKeys={[q.character().queryKey, q.shopItems().queryKey]}
      />
    );
  }
  if (!locationId) {
    return (
      <div className="space-y-2">
        <EmptyState
          title="No local shop yet"
          body="Choose a destination on the map to browse its shops."
        />
        <Button asChild variant="outline" size="sm">
          <Link to="/map">Open map</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-3 text-sm">
        <strong>
          {shopSlug && stores.length === 1 ? stores[0]?.[1] : (locationName ?? "Local shops")}
        </strong>
        <span className="text-muted-foreground">
          Cash{" "}
          <strong className="text-foreground">
            {wallet.data ? formatNaira(wallet.data.balance) : "—"}
          </strong>
        </span>
      </div>
      {!online && (
        <p role="status" className="rounded-lg bg-muted p-3 text-sm">
          Offline. Reconnect to buy or sell.
        </p>
      )}
      {(wallet.isError || inventory.isError) && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
          <p>Wallet or inventory failed to load.</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              if (wallet.isError) void wallet.refetch();
              if (inventory.isError) void inventory.refetch();
            }}
          >
            Reload
          </Button>
        </div>
      )}
      {clock.isError &&
        local.some(({ shop }) => shop?.is_open && shop.opening_hour !== shop.closing_hour) && (
          <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
            <p>Shop hours could not load.</p>
            <Button type="button" size="sm" variant="outline" onClick={() => void clock.refetch()}>
              Reload shop hours
            </Button>
          </div>
        )}
      {local.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <label className="relative min-w-0 flex-1 basis-48">
            <span className="sr-only">Search shop offers</span>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search items"
              className="h-11 w-full rounded-full border border-border bg-background pl-9 pr-3 text-sm"
            />
          </label>
          {stores.length > 1 && (
            <label className="min-w-0 max-w-full">
              <span className="sr-only">Filter shop</span>
              <select
                value={selected}
                onChange={(event) => setStore(event.target.value)}
                className="h-11 max-w-full rounded-full border border-border bg-background px-3 text-sm"
              >
                <option value="">All local shops</option>
                {stores.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {transactionError && (
        <p role="alert" className="rounded-lg bg-muted p-3 text-sm text-destructive">
          {transactionError}
        </p>
      )}
      {visible.length > 0 ? (
        <section aria-labelledby={`${uid}-offers`}>
          <h2 id={`${uid}-offers`} className="mb-2 font-bold">
            {foodOnly ? "Food and drink" : "Shop offers"}
          </h2>
          <ul className={compact ? "grid min-w-0 gap-3" : "grid min-w-0 gap-3 md:grid-cols-2"}>
            {visible.map((offer) => (
              <ProductCard
                key={offer.id}
                offer={offer}
                cash={wallet.data?.balance}
                owned={inventory.data ? (owned.get(offer.item_id) ?? 0) : undefined}
                open={isOpen(offer)}
                checkingHours={hour === undefined}
                busy={!online || pendingId !== null}
                pending={pendingId === offer.id}
                quote={quotes[offer.id]}
                haggling={hagglingId === offer.id}
                onHaggle={(id) => void requestHaggle(id)}
                onBuy={(id, quantity) => {
                  const input: Purchase = {
                    shopItemId: id,
                    quantity,
                    requestId: crypto.randomUUID(),
                  };
                  void transact(id, async () => {
                    await purchase.mutateAsync(input);
                    // The server spends the quote with the purchase; drop it from the UI too.
                    setQuotes((current) => {
                      const next = { ...current };
                      delete next[id];
                      return next;
                    });
                  });
                }}
              />
            ))}
          </ul>
        </section>
      ) : (
        <EmptyState
          title={
            local.length
              ? "No matching items"
              : foodOnly
                ? "No food or drink listed here"
                : "No offers at this location"
          }
          body={
            local.length
              ? "Try another search or choose a different shop."
              : shopSlug
                ? "This shop has no listed offers right now."
                : "Open the map to visit another shopping district."
          }
        />
      )}
      {sellable.length > 0 && (
        <section aria-labelledby={`${uid}-sell`}>
          <h2 id={`${uid}-sell`} className="mb-2 font-bold">
            Sell from your bag
          </h2>
          {equipment.isError ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void equipment.refetch()}
            >
              Reload equipped items
            </Button>
          ) : equipment.isPending ? (
            <p role="status" className="mb-2 text-sm">
              Checking equipped items…
            </p>
          ) : null}
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {sellable.map(({ entry, offer, price }) => (
              <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div className="min-w-0">
                  <p className="break-words font-semibold">{entry.item?.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {entry.quantity} owned · {formatNaira(price)} at {offer.shop?.name}
                  </p>
                </div>
                {equipped.has(entry.item_id) ? (
                  <span className="text-xs text-muted-foreground">Unequip to sell</span>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!online || pendingId !== null || !equipment.data || !wallet.data}
                    aria-label={`Sell one ${entry.item?.name ?? "item"}`}
                    onClick={() =>
                      void transact(entry.id, () =>
                        sale.mutateAsync({
                          shopId: offer.shop_id,
                          inventoryId: entry.id,
                          quantity: 1,
                        }),
                      )
                    }
                  >
                    {pendingId === entry.id ? "Selling…" : "Sell one"}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
