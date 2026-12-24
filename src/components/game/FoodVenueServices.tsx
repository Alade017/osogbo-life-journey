import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { fetchFridgeMeals, q, rpc, useGameAction } from "@/lib/game";
import { itemUseEffect } from "@/lib/item-service";
import { validatePlayerAction } from "@/lib/player-action-service";
import { isDiningItem } from "@/lib/food-venue";
import { MarketPage } from "@/routes/_authenticated/_game/market";

function hoursLeft(expiresAt: string | null): string {
  if (!expiresAt) return "keeps";
  const hours = Math.max(0, Math.round((Date.parse(expiresAt) - Date.now()) / 3_600_000));
  return hours < 1 ? "less than 1 hour left" : `${hours} hour${hours === 1 ? "" : "s"} left`;
}

export function FridgeMeals() {
  const fridge = useQuery({ queryKey: ["food-fridge"], queryFn: fetchFridgeMeals });
  const eat = useGameAction(rpc.eatFridgeMeal, {
    onSuccess: (result) =>
      toast.success(`Ate ${result.item}. Your needs and game time were updated.`),
  });
  const rows = fridge.data ?? [];
  return (
    <section className="space-y-2" aria-label="Your fridge">
      <h3 className="font-semibold">Your fridge</h3>
      <p className="text-sm text-muted-foreground">Cooked meals keep in the fridge for two days.</p>
      {fridge.isLoading && <p role="status">Loading your fridge…</p>}
      {fridge.isError && (
        <div role="alert">
          <p>Your fridge could not be loaded.</p>
          <button type="button" onClick={() => void fridge.refetch()}>
            Retry fridge
          </button>
        </div>
      )}
      {!fridge.isLoading && !fridge.isError && !rows.length && (
        <p className="text-sm">Your fridge is empty. Cook a meal to store it here.</p>
      )}
      <ul className="space-y-2">
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-edge p-3"
          >
            <span>
              {row.item?.name ?? "Meal"} · {row.quantity} · {hoursLeft(row.expires_at)}
            </span>
            <button
              type="button"
              className="rounded-full border border-edge bg-primary px-4 py-3 text-sm text-primary-foreground disabled:opacity-50"
              disabled={eat.isPending}
              onClick={() => eat.mutate({ stockId: row.id, requestId: crypto.randomUUID() })}
            >
              Eat a meal
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FoodBag() {
  const actor = useQuery(q.character());
  const inventory = useQuery(q.inventory());
  const eat = useGameAction(rpc.useInventoryItem, {
    onSuccess: () => toast.success("Item used. Your saved needs have been refreshed."),
  });
  const entries = (inventory.data ?? []).filter(
    (entry) => isDiningItem(entry.item ?? null) && entry.quantity > 0,
  );
  return (
    <>
      <FridgeMeals />
      <section className="space-y-2" aria-label="Eat or drink from your bag">
        <h3 className="font-semibold">Eat or drink from your bag</h3>
        <p className="text-sm text-muted-foreground">
          Purchasing adds items to your bag. Eating or drinking applies the configured item effect
          through the game server.
        </p>
        {inventory.isLoading && <p role="status">Loading your food…</p>}
        {(inventory.isError || actor.isError) && (
          <div role="alert">
            <p>Your bag could not be loaded.</p>
            <button
              type="button"
              onClick={() => {
                void inventory.refetch();
                void actor.refetch();
              }}
            >
              Retry bag
            </button>
          </div>
        )}
        {!inventory.isLoading && !inventory.isError && !entries.length && (
          <p className="text-sm">You have no food or drinks in your bag.</p>
        )}
        <ul className="space-y-2">
          {entries.map((entry) => {
            const effect = itemUseEffect(entry.item ?? null);
            const error = actor.data
              ? validatePlayerAction({
                  action: "use",
                  characterId: actor.data.id,
                  inventoryEntry: entry,
                })
              : "Player details are loading.";
            return (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-edge p-3"
              >
                <span>
                  {entry.item?.name} · {entry.quantity} in bag
                </span>
                <button
                  type="button"
                  className="rounded-full border border-edge bg-primary px-4 py-3 text-sm text-primary-foreground disabled:opacity-50"
                  disabled={!!error || !effect || eat.isPending}
                  title={error ?? undefined}
                  onClick={() => {
                    if (!error && effect) eat.mutate(entry.id);
                  }}
                >
                  {effect?.action === "drink" ? "Drink" : "Eat"}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

export function FoodVenueServices({
  shopSlug,
  initiallyOpen = false,
}: {
  shopSlug?: string | null;
  initiallyOpen?: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer rounded-lg border border-edge p-3 text-sm font-semibold">
        Browse food & eat
      </summary>
      {open && (
        <div className="mt-3 space-y-5">
          {shopSlug === undefined && (
            <p className="text-sm text-muted-foreground">
              Showing food offers from open shops at your current location.
            </p>
          )}
          <MarketPage embedded foodOnly {...(shopSlug != null ? { shopSlug } : {})} />
          <FoodBag />
        </div>
      )}
    </details>
  );
}
