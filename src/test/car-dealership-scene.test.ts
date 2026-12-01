import townData from "@/data/osogbo-town.json";
import { MAP_LANDMARK_LOCATION_SLUG } from "@/components/map/map-location-links";
import { describe, expect, it } from "vitest";
import { destinationSceneRoute } from "@/lib/destination-scene-route";
import { getLocationVenueDesign, hasLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";

describe("PrimeRide scene routing", () => {
  it("has its own venue design, so arriving does not redirect to the neighbourhood map", () => {
    expect(hasLocationVenueDesign("car-dealership")).toBe(true);
    expect(destinationSceneRoute({ slug: "car-dealership", type: "shop" })).toBeNull();
  });

  it("opens the dealership scene for the PrimeRide location", () => {
    const venue = getLocationVenueDesign("car-dealership", "PrimeRide");
    expect(resolveVenueScene("car-dealership", venue, "location-id")).toBe("dealership");
  });
});

describe("car dealership map landmark", () => {
  // The map unlocks a landmark only when its ID matches the live map_landmarks row, which is keyed
  // fuel-station. The location slug is car-dealership, so the two must stay separate.
  it("keeps the fuel-station landmark ID linked to the car-dealership location", () => {
    const landmark = townData.landmarks.find((place) => place.locationSlug === "car-dealership");
    expect(landmark?.id).toBe("fuel-station");
    expect(MAP_LANDMARK_LOCATION_SLUG["fuel-station"]).toBe("car-dealership");
  });
});
