import { isDiningItem } from "@/lib/food-venue";
import {
  canWalkInMallComplex,
  mallEscalatorBetween,
  mallEscalatorLanding,
  mallStopById,
  routeInMallComplex,
} from "./osun-mall-complex";
import { FISH_MARKET, fishMarketFixtures, fishMarketRoute } from "./fish-market-lot";
import { explicitFoodShopAccess, type FoodAccessLeg } from "./npc-population-food-local-access";
import type { PopulationFoodFacility } from "./npc-population-food";
import type { PopulationFoodCatalogueRow } from "./npc-population-food-catalogue";
import { nearestWalkPoint, type WalkPoint } from "./grid-walk-path";

export const OSUN_MALL_GROCERY_SHOP = "osun-mall-wholesale";
export function mallGroceryAccess(
  facility: PopulationFoodFacility,
  locationId: string,
  rows: readonly PopulationFoodCatalogueRow[],
) {
  if (facility.destination.locationSlug !== "osun-mall" || !facility.purposes.includes("groceries"))
    return null;
  return explicitFoodShopAccess(facility, locationId, OSUN_MALL_GROCERY_SHOP, rows);
}

/** Dedicated market needs a unique food-selling shop. Do not invent a slug or
 * authorize arbitrary shop rows if more than one storefront is present. */
export function fishMarketGroceryAccess(
  facility: PopulationFoodFacility,
  locationId: string,
  rows: readonly PopulationFoodCatalogueRow[],
) {
  if (
    facility.destination.locationSlug !== "fish-market" ||
    !facility.purposes.includes("groceries")
  )
    return null;
  const slugs = [
    ...new Set(
      rows
        .filter((row) => row.shop?.location_id === locationId && row.item && isDiningItem(row.item))
        .map((row) => row.shop!.slug),
    ),
  ];
  return slugs.length === 1 ? explicitFoodShopAccess(facility, locationId, slugs[0], rows) : null;
}
/** Entrance-to-stop trip on the current complex: parking level, escalator, retail floor and back. */
export const MALL_GROCERY_STOP: WalkPoint = nearestWalkPoint(
  [-9, -3],
  (point) => canWalkInMallComplex(1, point),
  6,
) ?? [-9, -3];
/** Index of the leg that ends at the grocery stop, where the purchase is recorded. */
export const MALL_GROCERY_CHECKOUT_LEG = 2;

export function mallGroceryLegs(): readonly FoodAccessLeg[] | null {
  const up = mallEscalatorBetween(0, 1);
  if (!up) return null;
  const entrance = mallStopById.entrance.point as WalkPoint;
  const lower = mallEscalatorLanding(up, 0) as WalkPoint;
  const upper = mallEscalatorLanding(up, 1) as WalkPoint;
  const stop = MALL_GROCERY_STOP;
  const routes = [
    routeInMallComplex(0, entrance, lower),
    [upper],
    routeInMallComplex(1, upper, stop),
    routeInMallComplex(1, stop, upper),
    [lower],
    routeInMallComplex(0, lower, entrance),
  ];
  if (routes.some((route) => !route?.length)) return null;
  const legs: Array<{ kind: "walk"; route: WalkPoint[]; target: WalkPoint; level: number }> = [
    { kind: "walk", route: routes[0]!, target: lower, level: 0 },
    { kind: "walk", route: routes[1]!, target: upper, level: 1 },
    { kind: "walk", route: routes[2]!, target: stop, level: 1 },
    { kind: "walk", route: routes[3]!, target: upper, level: 1 },
    { kind: "walk", route: routes[4]!, target: lower, level: 0 },
    { kind: "walk", route: routes[5]!, target: entrance, level: 0 },
  ];
  return legs;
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
    { kind: "walk", route: a, target: FISH_MARKET.porch },
    { kind: "door", route: [FISH_MARKET.hall], target: FISH_MARKET.hall },
    { kind: "walk", route: b, target: fixture.approach },
    { kind: "walk", route: c, target: scale.approach },
    { kind: "walk", route: d, target: FISH_MARKET.hall },
    { kind: "door", route: [FISH_MARKET.porch], target: FISH_MARKET.porch },
    { kind: "walk", route: e, target: FISH_MARKET.spawn },
  ];
}
