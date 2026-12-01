import { describe, expect, it } from "vitest";
import { destinationSceneRoute } from "@/lib/destination-scene-route";
import { getLocationVenueDesign, hasLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";

describe("Primeride scene routing", () => {
  it("has its own venue design, so arriving does not redirect to the neighbourhood map", () => {
    expect(hasLocationVenueDesign("primeride")).toBe(true);
    expect(destinationSceneRoute({ slug: "primeride", type: "shop" })).toBeNull();
  });

  it("opens the dealership scene for the Primeride location", () => {
    const venue = getLocationVenueDesign("primeride", "Primeride");
    expect(resolveVenueScene("primeride", venue, "location-id")).toBe("dealership");
  });
});
