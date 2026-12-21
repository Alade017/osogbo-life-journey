import { FUEL_AND_GO, fuelRoute, martFixtures } from "./fuel-and-go-lot";
import type { VenueFixture } from "@/lib/location-venue-designs";
import {
  bukaDoors,
  bukaStops,
  canWalkInBuka,
  routeInBuka,
  type BukaArea,
} from "./buka-compound";
import { NEIGHBORHOOD_INTERACTABLE_ZONES } from "./neighborhood-interactions";
import type { PopulationFoodFacility } from "./npc-population-food";
import type {
  PopulationFoodCatalogueRow,
  PopulationFoodShopAccess,
} from "./npc-population-food-catalogue";
import type { WalkPoint } from "./grid-walk-path";

export type FoodAccessLeg = Readonly<{
  kind: "walk" | "door";
  route: readonly WalkPoint[];
  target: WalkPoint;
  /** Floor of a multi-level venue; omitted for single-floor venues. */
  level?: number;
}>;
const reached = (a: WalkPoint, b: WalkPoint) =>
  a.every(Number.isFinite) &&
  b.every(Number.isFinite) &&
  Math.hypot(a[0] - b[0], a[1] - b[1]) <= 0.15;

/** Match the exact existing shop slug. A district-wide food query is not
 * a storefront binding; an unregistered zone must remain unavailable.
 */
export function explicitFoodShopAccess(
  facility: PopulationFoodFacility,
  locationId: string,
  shopSlug: string | null | undefined,
  rows: readonly PopulationFoodCatalogueRow[],
): PopulationFoodShopAccess | null {
  if (!locationId || !shopSlug?.trim()) return null;
  const shopIds = [
    ...new Set(
      rows
        .filter((row) => row.shop?.location_id === locationId && row.shop.slug === shopSlug)
        .map((row) => row.shop!.id),
    ),
  ];
  return shopIds.length === 1 ? { facility, locationId, shopIds } : null;
}

export function bukaDiningFixtures(area: "hall" | "patio"): readonly VenueFixture[] {
  return bukaStops[area]
    .filter((stop) => stop.kind === "table")
    .map((stop) => ({
      id: `buka-${area}-${stop.id}`,
      label: stop.label,
      detail: "Authored Buka dining station.",
      kind: "table" as const,
      // Use the authored clear approach point, not the occupied table footprint.
      position: [stop.approach[0], stop.approach[1]] as [number, number],
    }));
}

export function bukaPopulationAccess(
  facility: PopulationFoodFacility,
  locationId: string,
  rows: readonly PopulationFoodCatalogueRow[],
) {
  const zone = NEIGHBORHOOD_INTERACTABLE_ZONES.find(
    (item) =>
      item.id === facility.zoneId &&
      item.landmarkId === facility.id &&
      item.foodOnly &&
      item.venueInterior === "buka",
  );
  if (!zone) return null;
  const diningByArea = {
    hall: bukaDiningFixtures("hall"),
    patio: bukaDiningFixtures("patio"),
  };
  const entry: WalkPoint = bukaDoors.entrance.toPoint;
  const navigation = (area: BukaArea) => ({
    canWalk: (point: WalkPoint) => canWalkInBuka(area, point),
    route: (from: WalkPoint, to: WalkPoint) => routeInBuka(area, from, to),
    approach: (from: WalkPoint, fixture: VenueFixture) =>
      routeInBuka(area, from, [fixture.position[0], fixture.position[1]]),
  });
  return {
    zoneId: zone.id,
    exteriorAccess: zone.accessPoint,
    door: bukaDoors.entrance,
    exteriorEntry: bukaDoors.entrance.fromPoint,
    entry,
    dining: [...diningByArea.hall, ...diningByArea.patio],
    diningByArea,
    navigationByArea: {
      hall: navigation("hall"),
      patio: navigation("patio"),
    },
    shopAccess: explicitFoodShopAccess(facility, locationId, zone.shopSlug, rows),
  };
}

/** Plan each real leg separately. The doorway is the same authored crossing
 * used by the player. The renderer must open the door and confirm each arrival;
 * this function never places an actor or asserts that the door opened.
 */
export function planFuelMartPopulationAccess(from: WalkPoint): readonly FoodAccessLeg[] | null {
  const checkout = martFixtures.find((item) => item.id === "checkout");
  const snacks = martFixtures.find((item) => item.id === "snacks");
  if (!checkout || !snacks) return null;
  const outside = fuelRoute(from, FUEL_AND_GO.porch, false);
  const browse = fuelRoute(FUEL_AND_GO.shop, snacks.approach, true);
  const pay = fuelRoute(snacks.approach, checkout.approach, true);
  if (!outside?.length || !browse?.length || !pay?.length) return null;
  return [
    { kind: "walk", route: outside, target: FUEL_AND_GO.porch },
    { kind: "door", route: [FUEL_AND_GO.shop], target: FUEL_AND_GO.shop },
    { kind: "walk", route: browse, target: snacks.approach },
    { kind: "walk", route: pay, target: checkout.approach },
  ];
}

export function advanceFoodAccessLeg(
  legs: readonly FoodAccessLeg[],
  index: number,
  position: WalkPoint,
  doorOpen: boolean,
): number {
  const leg = legs[index];
  if (!leg || (leg.kind === "door" && !doorOpen) || !reached(position, leg.target)) return index;
  return index + 1;
}

export function fuelMartPopulationShopAccess(
  facility: PopulationFoodFacility,
  locationId: string,
  rows: readonly PopulationFoodCatalogueRow[],
): PopulationFoodShopAccess | null {
  if (
    facility.destination.kind !== "venue" ||
    facility.destination.locationSlug !== "fuel-and-go" ||
    (!facility.purposes.includes("ready-to-eat") && !facility.purposes.includes("groceries"))
  )
    return null;
  return explicitFoodShopAccess(facility, locationId, FUEL_AND_GO.shopSlug, rows);
}

/** Reverse the authored legs to leave the store and reach the original forecourt entry. */
export function planFuelMartPopulationExit(): readonly FoodAccessLeg[] | null {
  const checkout = martFixtures.find((item) => item.id === "checkout");
  if (!checkout) return null;
  const inside = fuelRoute(checkout.approach, FUEL_AND_GO.shop, true);
  const outside = fuelRoute(FUEL_AND_GO.porch, FUEL_AND_GO.spawn, false);
  if (!inside?.length || !outside?.length) return null;
  return [
    { kind: "walk", route: inside, target: FUEL_AND_GO.shop },
    { kind: "door", route: [FUEL_AND_GO.porch], target: FUEL_AND_GO.porch },
    { kind: "walk", route: outside, target: FUEL_AND_GO.spawn },
  ];
}
