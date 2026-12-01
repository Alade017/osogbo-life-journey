import { describe, expect, it } from "vitest";
import { getLocationVenueDesign, type LocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene, type VenueSceneKind } from "@/lib/venue-scene-resolver";

const base = getLocationVenueDesign("unknown-location", "Test Venue");
const cases: [Partial<LocationVenueDesign>, VenueSceneKind][] = [
  [{ scene: "clinic" }, "clinic"],
  [{ scene: "worship" }, "worship"],
  [{ scene: "campus" }, "campus"],
  [{ civicService: "police" }, "civic"],
  [{ transportPark: true }, "transport"],
  [{ scene: "healthcare" }, "healthcare"],
  [{ scene: "market" }, "market"],
  [{ scene: "workplace" }, "workplace"],
  [{ retailInterior: true }, "retail"],
  [{ foodInterior: "buka" }, "food"],
  [{ foodInterior: "courtyard" }, "food"],
  [{ environment: { url: "/test.glb" } }, "environment"],
  [{}, "generic"],
];

describe("resolveVenueScene", () => {
  it("selects the full Oja-Oba compound on arrival and the existing hall for embedded views", () => {
    const venue = getLocationVenueDesign("oja-oba", "Oja-Oba Central Market");
    expect(resolveVenueScene("oja-oba", venue, "market-location")).toBe("ojaObaMarket");
    expect(resolveVenueScene("oja-oba", venue)).toBe("market");
  });

  it.each(cases)("resolves %j to %s", (design, expected) => {
    expect(resolveVenueScene("test-venue", { ...base, ...design })).toBe(expected);
  });

  it("opens Community Pharmacy on its dedicated lot", () => {
    const pharmacy = getLocationVenueDesign("community-pharmacy", "Community Pharmacy");
    expect(resolveVenueScene("community-pharmacy", pharmacy)).toBe("pharmacy");
  });

  it("opens Old Town Library on its dedicated lot", () => {
    expect(
      resolveVenueScene(
        "old-town-library",
        getLocationVenueDesign("old-town-library", "Old Town Library"),
      ),
    ).toBe("library");
  });

  it("opens Youth Arts Centre on its walkable lot", () => {
    const venue = getLocationVenueDesign("youth-arts-centre", "Youth Arts Centre");
    expect(resolveVenueScene("youth-arts-centre", venue)).toBe("artsCentre");
  });

  it("opens the Post Office on its dedicated lot", () => {
    const venue = getLocationVenueDesign("post-office", "Post Office");
    expect(resolveVenueScene("post-office", venue)).toBe("postOffice");
  });

  it("opens Cinema Star in its dedicated venue", () => {
    const venue = getLocationVenueDesign("cinema-star", "Cinema Star");
    expect(resolveVenueScene("cinema-star", venue)).toBe("cinema");
  });

  it("opens Lagoon Hotel in its dedicated venue", () => {
    const venue = getLocationVenueDesign("lagoon-hotel", "Lagoon Hotel");
    expect(resolveVenueScene("lagoon-hotel", venue)).toBe("hotel");
  });

  it("opens Fuel and Go in the walkable station scene", () => {
    const venue = getLocationVenueDesign("fuel-and-go", "Fuel and Go Station");
    expect(resolveVenueScene("fuel-and-go", venue)).toBe("fuelStation");
  });

  it("opens Lantern Club in its dedicated nightclub scene", () => {
    const venue = getLocationVenueDesign("lantern-club", "Lantern Club");
    expect(resolveVenueScene("lantern-club", venue)).toBe("nightclub");
  });

  it("opens the Community Sports Ground in its compound scene", () => {
    const venue = getLocationVenueDesign("sports-ground", "Community Sports Ground");
    expect(resolveVenueScene("sports-ground", venue)).toBe("sportsGround");
  });

  it("opens Fish Market in its distinct trading hall scene", () => {
    const venue = getLocationVenueDesign("fish-market", "Fish Market");
    expect(resolveVenueScene("fish-market", venue)).toBe("fishMarket");
  });

  it("requires a location ID for the mall", () => {
    expect(resolveVenueScene("osun-mall", base, "location-1")).toBe("mall");
    expect(resolveVenueScene("osun-mall", base)).toBe("generic");
  });

  it("routes replacement showrooms without replacing the separate cinema or post office", () => {
    expect(resolveVenueScene("car-dealership", base)).toBe("dealership");
    expect(resolveVenueScene("cinema-event-hall", base)).toBe("dealership");
    expect(resolveVenueScene("post-office-cafe", base)).toBe("electronicsShowroom");
    expect(resolveVenueScene("cinema-star", base)).toBe("cinema");
    expect(resolveVenueScene("post-office", base)).toBe("postOffice");
  });

  it("preserves bank selection", () => {
    const bank = getLocationVenueDesign("cedar-bank", "Cedar Bank");
    expect(resolveVenueScene("cedar-bank", bank)).toBe("bank");
  });

  it("preserves specialized scene priority", () => {
    expect(
      resolveVenueScene("test-venue", {
        ...base,
        scene: "clinic",
        civicService: "police",
        retailInterior: true,
        environment: { url: "/test.glb" },
      }),
    ).toBe("clinic");
  });

  it("prioritizes built interiors over GLTF environments", () => {
    expect(
      resolveVenueScene("test-venue", {
        ...base,
        retailInterior: true,
        environment: { url: "/test.glb" },
      }),
    ).toBe("retail");
  });

  it("preserves bank priority over transport", () => {
    expect(
      resolveVenueScene("test-venue", {
        ...base,
        bankInterior: "teller-hall",
        transportPark: true,
      }),
    ).toBe("bank");
  });
});
