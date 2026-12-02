import { describe, expect, it } from "vitest";
import townData from "@/data/osogbo-town.json";
import {
  getLocationVenueDesign,
  hasAuthoritativeLocationArrival,
  hasLocationVenueDesign,
} from "@/lib/location-venue-designs";

describe("location venue designs", () => {
  it("provides a distinct set of interactive fixtures for every current map location", () => {
    const designs = townData.landmarks
      .filter(
        (landmark): landmark is typeof landmark & { locationSlug: string } =>
          typeof landmark.locationSlug === "string",
      )
      .filter(
        (landmark, index, all) =>
          all.findIndex((item) => item.locationSlug === landmark.locationSlug) === index,
      )
      .map((landmark) => getLocationVenueDesign(landmark.locationSlug, landmark.label));

    expect(designs.length).toBeGreaterThan(0);
    expect(new Set(designs.map((design) => design.name)).size).toBe(designs.length);

    for (const design of designs) {
      expect(design.fixtures.length).toBeGreaterThanOrEqual(3);
      expect(new Set(design.fixtures.map((fixture) => fixture.id)).size).toBe(
        design.fixtures.length,
      );
      expect(design.fixtures.every((fixture) => fixture.detail.length > 0)).toBe(true);
    }
  });

  it("uses a neutral local design for newly returned locations without inventing state actions", () => {
    const design = getLocationVenueDesign("new-location", "New Location");
    expect(design.name).toBe("New Location");
    expect(design.fixtures.map((fixture) => fixture.kind)).toContain("table");
    expect(hasLocationVenueDesign("new-location")).toBe(false);
    expect(hasLocationVenueDesign("osun-mall")).toBe(true);
  });

  it("only confirms arrival when the authoritative current location matches the destination", () => {
    expect(hasAuthoritativeLocationArrival("location-1", "location-1")).toBe(true);
    expect(hasAuthoritativeLocationArrival("location-1", "location-2")).toBe(false);
    expect(hasAuthoritativeLocationArrival(null, "location-1")).toBe(false);
    expect(hasAuthoritativeLocationArrival(undefined, undefined)).toBe(false);
  });
});

it("selects destination scenes from venue metadata without changing transaction data", () => {
  const campus = getLocationVenueDesign("student-district", "Campus");
  const market = getLocationVenueDesign("oja-oba", "Oja-Oba");
  expect(campus.scene).toBe("campus");
  expect(market.scene).toBe("market");
  expect(market.fixtures.map((fixture) => fixture.id)).toEqual([
    "oja-oba-produce-counter",
    "oja-oba-staples-shelves",
    "oja-oba-household-table",
    "oja-oba-trader-seats",
  ]);
  expect(getLocationVenueDesign("new-location", "New").scene).toBeUndefined();
});

it.each(["community-police", "civic-court"])(
  "fits %s public and staff fixtures within its scene",
  (slug) => {
    const design = getLocationVenueDesign(slug, slug);
    expect(design.civicService).toBe(slug === "community-police" ? "fire-rescue" : "civic");
    expect(design.sceneBounds).toEqual({ width: 14, depth: 11 });
    for (const item of design.fixtures) {
      expect(Math.abs(item.position[0])).toBeLessThan(design.sceneBounds!.width / 2);
      expect(Math.abs(item.position[1])).toBeLessThan(design.sceneBounds!.depth / 2);
    }
  },
);

it("repurposes the legacy Town Market as a building supplies venue without a seafood model", () => {
  const design = getLocationVenueDesign("town-market", "Town Market");
  expect(design.name).toBe("Osun Building Materials Centre");
  expect(design.environment).toBeUndefined();
  expect(design.fixtures.map((item) => item.id)).toContain("plumbing-electrical");
  expect(townData.landmarks.find((item) => item.id === "town-market")?.label).toBe(design.name);
});

it("provides dedicated tailoring models at the original location", () => {
  const design = getLocationVenueDesign("hair-salon-tailor", "Hair Salon and Tailor");
  expect(design.name).toBe("Osun Fashion & Tailoring Studio");
  expect(design.fixtures.map((item) => item.tailoringModel)).toEqual([
    "reception", "sewing", "fabric", "cutting", "garments", "fitting",
  ]);
  expect(townData.landmarks.find((item) => item.id === "hair-salon-tailor")?.label).toBe(design.name);
});
