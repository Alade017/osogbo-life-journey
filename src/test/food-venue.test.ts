import { expect, it } from "vitest";
import { isDiningItem } from "@/lib/food-venue";
import { BUKA_VENUE_DESIGN, getLocationVenueDesign } from "@/lib/location-venue-designs";
import { riversideCounters, RIVERSIDE_FOOD_COURT_SLUG } from "@/game/riverside-food-court";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";
import { FOOD_VENUE_LAYOUTS } from "@/game/food-venue-layout";
it("uses the existing inventory categories for food offers", () => {
  const item = (category: string) => ({
    category,
    icon: "",
    slug: "catalog-item",
    name: "Catalog item",
  });
  expect(isDiningItem(item("food"))).toBe(true);
  expect(isDiningItem(item("drinks"))).toBe(true);
  expect(isDiningItem(item("electronics"))).toBe(false);
  expect(isDiningItem(null)).toBe(false);
});
it("uses the dedicated Riverside pavilion and retains the Buka canteen layout", () => {
  const court = getLocationVenueDesign(RIVERSIDE_FOOD_COURT_SLUG, "Riverside");
  expect(resolveVenueScene(RIVERSIDE_FOOD_COURT_SLUG, court)).toBe("riversideFoodCourt");
  expect(court.environment).toBeUndefined();
  expect(court.fixtures.filter(({ kind }) => kind === "counter").map(({ id }) => id)).toEqual(
    riversideCounters.map(({ id }) => id),
  );
  expect(BUKA_VENUE_DESIGN.foodInterior).toBe("buka");
  for (const f of BUKA_VENUE_DESIGN.fixtures) {
    expect(Math.abs(f.position[0])).toBeLessThan(FOOD_VENUE_LAYOUTS.buka.width / 2);
    expect(Math.abs(f.position[1])).toBeLessThan(FOOD_VENUE_LAYOUTS.buka.depth / 2);
  }
});
