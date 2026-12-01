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
