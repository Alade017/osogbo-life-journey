import { describe, expect, it } from "vitest";
import { districtSpotlight } from "@/lib/district-spotlight";

describe("district spotlight", () => {
  it("describes the district that holds a location, with its landmarks", () => {
    const spotlight = districtSpotlight("oja-oba");
    expect(spotlight).not.toBeNull();
    expect(spotlight?.id).toBe("oja-oba");
    expect(spotlight?.landmarks.length).toBeGreaterThan(0);
  });

  it.each([
    ["community-clinic", "Isale-Aro"],
    ["osun-specialist-hospital", "Oke-Baale"],
    ["osun-veterinary-clinic", "Riverside (Osun Grove Axis)"],
    ["community-pharmacy", "Oja-Oba"],
    ["neighborhood-play-park", "Oke-Fia"],
  ])("shows the approved district for %s", (slug, name) => {
    expect(districtSpotlight(slug)?.name).toBe(name);
  });

  it("returns nothing for a location that is not a landmark", () => {
    expect(districtSpotlight("not-a-real-place")).toBeNull();
    expect(districtSpotlight(null)).toBeNull();
  });
});
