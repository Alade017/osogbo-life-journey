import { describe, expect, it } from "vitest";
import { isRetiredLocation, RETIRED_LOCATION_SLUGS } from "@/lib/retired-locations";

describe("Adire destination retirement", () => {
  it("excludes redundant destinations without retiring the working crafting district or market", () => {
    expect(isRetiredLocation("adire-makers-yard")).toBe(true);
    expect(isRetiredLocation("adire-cloth-market")).toBe(true);
    expect(RETIRED_LOCATION_SLUGS.slice(1, -1).split(",")).toContain("adire-cloth-market");
    expect(isRetiredLocation("city-centre")).toBe(false);
    expect(isRetiredLocation("oja-oba")).toBe(false);
  });
});
