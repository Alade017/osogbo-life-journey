import { isDiningItem } from "@/lib/food-venue";
import { MALL_ENTRANCE, MALL_BROWSE_SPOTS, MALL_TILL_QUEUE, findMallPath } from "./osun-mall-layout";
import { FISH_MARKET, fishMarketFixtures, fishMarketRoute } from "./fish-market-lot";
import { explicitFoodShopAccess, type FoodAccessLeg } from "./npc-population-food-local-access";
import type { PopulationFoodFacility } from "./npc-population-food";
import type { PopulationFoodCatalogueRow } from "./npc-population-food-catalogue";
import type { WalkPoint } from "./grid-walk-path";

export const OSUN_MALL_GROCERY_SHOP = "osun-mall-wholesale";
export function mallGroceryAccess(facility: PopulationFoodFacility, locationId: string, rows: readonly PopulationFoodCatalogueRow[]) {
  if (facility.destination.locationSlug !== "osun-mall" || !facility.purposes.includes("groceries")) return null;
  return explicitFoodShopAccess(facility, locationId, OSUN_MALL_GROCERY_SHOP, rows);
}

/** Dedicated market needs a unique food-selling shop. Do not invent a slug or
 * authorize arbitrary shop rows if more than one storefront is present. */
export function fishMarketGroceryAccess(facility: PopulationFoodFacility, locationId: string, rows: readonly PopulationFoodCatalogueRow[]) {
  if (facility.destination.locationSlug !== "fish-market" || !facility.purposes.includes("groceries")) return null;
  const slugs = [...new Set(rows.filter((row) => row.shop?.location_id === locationId &&
    row.item && isDiningItem(row.item)).map((row) => row.shop!.slug))];
  return slugs.length === 1 ? explicitFoodShopAccess(facility, locationId, slugs[0], rows) : null;
}
export function mallGroceryLegs(): readonly FoodAccessLeg[] | null {
  const browse = MALL_BROWSE_SPOTS[2];
  const till = MALL_TILL_QUEUE[0];
  if (!browse || !till) return null;
  const a = findMallPath(MALL_ENTRANCE, browse);
  const b = findMallPath(browse, till);
  const c = findMallPath(till, MALL_ENTRANCE);
  return a?.length && b?.length && c?.length ? [
    { kind: "walk", route: a, target: browse },
    { kind: "walk", route: b, target: till },
    { kind: "walk", route: c, target: MALL_ENTRANCE },
  ] : null;
}
export function fishGroceryLegs(counter: "fresh" | "smoked"): readonly FoodAccessLeg[] | null {
  const fixture = fishMarketFixtures.find((item) => item.id === counter);
  const scale = fishMarketFixtures.find((item) => item.id === "scale");
  if (!fixture || !scale) return null;
  const a = fishMarketRoute(FISH_MARKET.spawn, FISH_MARKET.porch, false);
  const b = fishMarketRoute(FISH_MARKET.hall, fixture.approach, true);
  const c = fishMarketRoute(fixture.approach, scale.approach, true);
  const d = fishMarketRoute(scale.approach, FISH_MARKET.hall, true);
  const e = fishMarketRoute(FISH_MARKET.porch, FISH_MARKET.spawn, false);
  if (!a?.length || !b?.length || !c?.length || !d?.length || !e?.length) return null;
  return [
    {kind:"walk",route:a,target:FISH_MARKET.porch},
    {kind:"door",route:[FISH_MARKET.hall],target:FISH_MARKET.hall},
    {kind:"walk",route:b,target:fixture.approach},
    {kind:"walk",route:c,target:scale.approach},
    {kind:"walk",route:d,target:FISH_MARKET.hall},
    {kind:"door",route:[FISH_MARKET.porch],target:FISH_MARKET.porch},
    {kind:"walk",route:e,target:FISH_MARKET.spawn},
  ];
}
