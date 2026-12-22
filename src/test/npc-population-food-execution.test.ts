import { describe, expect, it } from "vitest";
import { foodPopulationPortal, foodVenueShopAccess } from "@/game/npc-population-food-execution";
import { populationFoodFacilities } from "@/game/npc-population-food";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { riverside, riversideHallNavigation } from "@/game/riverside-food-court";
import type { PopulationRoadAccess } from "@/game/npc-population-road-access";

describe("food venue execution boundary", () => {
  const facility = populationFoodFacilities(() => true).find(
    (item) => item.id === "riverside-food-court",
  )!;
  const design = getLocationVenueDesign("riverside-food-court", "Food court");
  const nav = riversideHallNavigation();
  const entry = nav.entry;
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
  const verifiedRoads: PopulationRoadAccess[] = [{
    ...roads[0]!,
    neighborhoodApproachVerified: true,
    neighborhoodApproach: {
      approachPoint: { x: 400, y: 300 },
      approachCell: [2, 2],
      exteriorRoadCell: [1, 1],
      pedestrianRoute: [[1, 1], [1, 2], [2, 2]],
    },
  }];
  it("requires a verified neighborhood approach and walkable venue entry", () => {
    expect(nav.entry).toEqual(riverside.hallDoor);
    expect(nav.canWalk(nav.entry)).toBe(true);
    expect(foodPopulationPortal(facility, [], entry, nav.canWalk)).toBeNull();
    expect(foodPopulationPortal(facility, roads, entry, nav.canWalk)).toBeNull();
    expect(foodPopulationPortal(facility, verifiedRoads, entry, () => false)).toBeNull();
    const portal = foodPopulationPortal(facility, verifiedRoads, entry, nav.canWalk);
    expect(portal?.interior).toEqual(facility.destination);
    expect(portal?.exterior.accessCell).toEqual([2, 2]);
    expect(portal?.exteriorApproach?.pedestrianRoute).toEqual([[1, 1], [1, 2], [2, 2]]);
    const brokenRoute: PopulationRoadAccess[] = [{
      ...verifiedRoads[0]!,
      neighborhoodApproach: {
        ...verifiedRoads[0]!.neighborhoodApproach!,
        pedestrianRoute: [[1, 1], [2, 2]],
      },
    }];
    expect(foodPopulationPortal(facility, brokenRoute, entry, nav.canWalk)).toBeNull();
    expect(foodPopulationPortal(facility, [...verifiedRoads, ...verifiedRoads], entry, nav.canWalk)).toBeNull();
  });
  it("does not infer shop access for a neighborhood zone or missing catalogue", () => {
    expect(foodVenueShopAccess(facility, "location", [])).toBeNull();
    const buka = populationFoodFacilities(() => true).find((item) => item.id === "olaiya-buka")!;
    expect(foodPopulationPortal(buka, roads, entry, nav.canWalk)).toBeNull();
  });
});
