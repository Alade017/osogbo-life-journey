import { populationMealEffect, type PopulationMealEffect } from "./npc-population-meal-effects";
import { purchaseTotal, shopIsOpen } from "@/lib/economy-service";
import { isDiningItem } from "@/lib/food-venue";
import type { ItemDefinition } from "@/lib/player-state";
import type { PopulationFoodFacility, PopulationFoodPurpose } from "./npc-population-food";
import type { PopulationAgent } from "./npc-population-runtime";

export type PopulationFoodItem = Pick<ItemDefinition, "id" | "slug" | "name" | "category" | "icon" |
  "usable" | "effects" | "buy_price" | "max_stack" | "stackable">;
export type PopulationFoodCatalogueRow = Readonly<{
  id: string;
  is_available: boolean;
  buy_price: number | null;
  minimum_quantity: number;
  stock: number | null;
  item: PopulationFoodItem | null;
  shop: Readonly<{
    id: string; slug: string; location_id: string; is_open: boolean;
    opening_hour: number; closing_hour: number;
  }> | null;
}>;
export type PopulationFoodStock = Readonly<{
  itemId: string;
  name: string;
  quantity: number;
  preparation: "consumable" | "ingredient";
  mealEffect?: PopulationMealEffect | undefined;
}>;
export type PopulationFoodOffer = Readonly<{
  id: string;
  item: PopulationFoodItem;
  preparation: PopulationFoodStock["preparation"];
  quantity: number;
  total: number;
}>;
/** Explicit mapping supplied by a mounted shop adapter. A district match alone
 * must never authorize a purchase from a different storefront or neighborhood zone.
 */
export type PopulationFoodShopAccess = Readonly<{
  facility: PopulationFoodFacility;
  locationId: string;
  shopIds: readonly string[];
}>;

/** Reuse catalogue usability rather than guessing food preparation from its name.
 * A non-usable grocery is stored as an ingredient, never consumed directly.
 */
export function populationFoodOffers(
  agent: PopulationAgent,
  access: PopulationFoodShopAccess,
  rows: readonly PopulationFoodCatalogueRow[],
  purpose: PopulationFoodPurpose,
  hour: number,
): readonly PopulationFoodOffer[] {
  if (!access.facility.purposes.includes(purpose) || !access.locationId || !access.shopIds.length)
    return [];
  const inventory = agent.foodInventory ?? [];
  return rows.flatMap((row): PopulationFoodOffer[] => {
    const { item, shop } = row;
    if (!row.is_available || !item || !shop || !access.shopIds.includes(shop.id) ||
        shop.location_id !== access.locationId || !isDiningItem(item) ||
        !shopIsOpen(shop.is_open, shop.opening_hour, shop.closing_hour, hour)) return [];
    const preparation = item.usable ? "consumable" : "ingredient";
    if (purpose !== "groceries" && (preparation !== "consumable" || !populationMealEffect(item.effects))) return [];
    const owned = inventory.find((entry) => entry.itemId === item.id)?.quantity ?? 0;
    const capacity = Math.min(item.max_stack, item.stackable ? item.max_stack : 1) - owned;
    const quantity = row.minimum_quantity;
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > capacity ||
        (row.stock !== null && (!Number.isSafeInteger(row.stock) || row.stock < quantity))) return [];
    const quote = purchaseTotal(row.buy_price ?? item.buy_price, quantity, agent.budget.cash);
    if (quote.error) return [];
    return [{ id: row.id, item, preparation, quantity, total: quote.total }];
  }).sort((a, b) => a.total - b.total || a.id.localeCompare(b.id));
}

/** Update only NPC-owned stock; no player inventory mutation. */
export function addPopulationFoodStock(
  inventory: readonly PopulationFoodStock[],
  offer: PopulationFoodOffer,
): readonly PopulationFoodStock[] {
  const current = inventory.find((entry) => entry.itemId === offer.item.id);
  const next: PopulationFoodStock = {
    itemId: offer.item.id, name: offer.item.name,
    quantity: (current?.quantity ?? 0) + offer.quantity,
    preparation: offer.preparation,
    mealEffect: offer.preparation === "consumable" ? populationMealEffect(offer.item.effects) ?? undefined : undefined,
  };
  return current ? inventory.map((entry) => entry === current ? next : entry) : [...inventory, next];
}
