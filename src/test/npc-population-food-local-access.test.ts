import { describe, expect, it } from "vitest";
import { populationFoodFacilities } from "@/game/npc-population-food";
import { FUEL_AND_GO } from "@/game/fuel-and-go-lot";
import { bukaStops } from "@/game/buka-compound";
import { NEIGHBORHOOD_INTERACTABLE_ZONES } from "@/game/neighborhood-interactions";
import { advanceFoodAccessLeg, bukaPopulationAccess, planFuelMartPopulationAccess, explicitFoodShopAccess, fuelMartPopulationShopAccess } from "@/game/npc-population-food-local-access";
import type { PopulationFoodCatalogueRow } from "@/game/npc-population-food-catalogue";

const facilities = populationFoodFacilities(() => true);
const buka = facilities.find((item) => item.id === "olaiya-buka")!;
const fuel = facilities.find((item) => item.id === "fuel-and-go")!;
const row: PopulationFoodCatalogueRow = {
  id: "offer", is_available: true, buy_price: 100, minimum_quantity: 1, stock: 10, item: null,
  shop: { id: "mart", slug: FUEL_AND_GO.shopSlug, location_id: "location", is_open: true, opening_hour: 0, closing_hour: 0 },
};
describe("local food access adapters", () => {
  it("preserves the Buka zone and refuses an unbound storefront", () => {
    const access = bukaPopulationAccess(buka, "location", [row]);
    expect(access?.zoneId).toBe("zone-buka-stall");
    expect(buka.destination).toEqual({ kind: "district", districtId: "olaiya", locationSlug: null, landmarkId: null });
    expect(access?.shopAccess).toBeNull();
    expect(access?.dining.map((fixture) => fixture.position)).toEqual([
      ...bukaStops.hall.filter((stop) => stop.kind === "table").map((stop) => stop.approach),
      ...bukaStops.patio.filter((stop) => stop.kind === "table").map((stop) => stop.approach),
    ]);
    expect(access?.navigationByArea.hall.canWalk(access.entry)).toBe(true);
    expect(access?.navigationByArea.hall.route(access.entry, bukaStops.hall.find((stop) => stop.id === "shared")!.approach)).not.toBeNull();
    expect(access?.navigationByArea.patio.route([11.5, 5], bukaStops.patio.find((stop) => stop.id === "patio-table")!.approach)).not.toBeNull();
    expect(explicitFoodShopAccess(buka, "location", undefined, [row])).toBeNull();
  });
  it("binds Buka dining only to its authored storefront", () => {
    const zone = NEIGHBORHOOD_INTERACTABLE_ZONES.find((item) => item.id === "zone-buka-stall")!;
    const bukaRow: PopulationFoodCatalogueRow = {
      ...row,
      shop: { ...row.shop!, slug: zone.shopSlug ?? "", id: "buka-shop" },
    };
    expect(bukaPopulationAccess(buka, "location", [bukaRow])?.shopAccess?.shopIds).toEqual(["buka-shop"]);
    expect(bukaPopulationAccess(buka, "location", [{ ...bukaRow, shop: { ...bukaRow.shop!, slug: "unrelated-shop" } }])?.shopAccess).toBeNull();
  });
  it("uses the actual Fuel & Go shop binding rather than any local offer", () => {
    expect(fuelMartPopulationShopAccess(fuel, "location", [row])?.shopIds).toEqual(["mart"]);
    expect(fuelMartPopulationShopAccess(fuel, "other", [row])).toBeNull();
    expect(fuelMartPopulationShopAccess(fuel, "location", [{...row, shop: {...row.shop!, slug: "other"}}])).toBeNull();
  });
  it("requires physical arrival and an open door before advancing the crossing", () => {
    const legs = planFuelMartPopulationAccess(FUEL_AND_GO.spawn);
    expect(legs).not.toBeNull();
    if (!legs) throw new Error("Missing authored route");
    expect(advanceFoodAccessLeg(legs, 0, FUEL_AND_GO.spawn, false)).toBe(0);
    expect(advanceFoodAccessLeg(legs, 0, FUEL_AND_GO.porch, false)).toBe(1);
    expect(advanceFoodAccessLeg(legs, 1, FUEL_AND_GO.shop, false)).toBe(1);
    expect(advanceFoodAccessLeg(legs, 1, FUEL_AND_GO.shop, true)).toBe(2);
  });
});
