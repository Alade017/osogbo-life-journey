import { describe, expect, it } from "vitest";
import { foodPopulationPortal, foodVenueShopAccess } from "@/game/npc-population-food-execution";
import { populationFoodFacilities } from "@/game/npc-population-food";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { riversideHallNavigation } from "@/game/riverside-food-court";
import type { PopulationRoadAccess } from "@/game/npc-population-road-access";

describe("food venue execution boundary", () => {
  const facility = populationFoodFacilities(() => true).find(
    (item) => item.id === "riverside-food-court",
  )!;
  const design = getLocationVenueDesign("riverside-food-court", "Food court");
  const nav = riversideHallNavigation();
  const entry = [nav.spawn[0], nav.spawn[2]] as const;
  const roads: PopulationRoadAccess[] = [
    {
      landmarkId: facility.id,
      locationSlug: "riverside-food-court",
      districtId: "riverside",
      roadCells: [[1, 1]],
      entranceVerified: false,
      neighborhoodApproachVerified: false,
      neighborhoodApproach: null,
    },
  ];
  it("requires matching frontage and walkable entry without inventing a journey", () => {
    expect(foodPopulationPortal(facility, [], entry, nav.canWalk)).toBeNull();
    expect(foodPopulationPortal(facility, roads, entry, () => false)).toBeNull();
    expect(foodPopulationPortal(facility, roads, entry, nav.canWalk)?.interior).toEqual(
      facility.destination,
    );
    expect(foodPopulationPortal(facility, [...roads, ...roads], entry, nav.canWalk)).toBeNull();
  });
  it("does not infer shop access for a neighborhood zone or missing catalogue", () => {
    expect(foodVenueShopAccess(facility, "location", [])).toBeNull();
    const buka = populationFoodFacilities(() => true).find((item) => item.id === "olaiya-buka")!;
    expect(foodPopulationPortal(buka, roads, entry, nav.canWalk)).toBeNull();
  });
});
