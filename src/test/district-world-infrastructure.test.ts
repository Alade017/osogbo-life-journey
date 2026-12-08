import { describe, expect, it } from "vitest";
import type { DistrictLayout } from "@/game/districts/district-layout";
import { resolveDistrictConnection } from "@/game/districts/district-connections";
import { createDistrictClearance } from "@/game/districts/district-clearance";
import { districtMapFrame, mapToDistrictMetres, districtMetresToMap, districtLandmarks } from "@/game/districts/district-map-data";
import { namedDistrictStreets, resolveDistrictStreet } from "@/game/districts/district-streets-registry";
import { validateDistrictBlueprint } from "@/game/districts/create-district-layout";

const source: DistrictLayout = {
  slug: "old-garage", name: "Test source", sizeM: 300,
  roads: [
    { id: "h", axis: "horizontal", offsetM: 0, widthM: 12, kind: "street" },
    { id: "v", axis: "vertical", offsetM: 0, widthM: 12, kind: "street" },
  ],
  exits: [{ id: "north", edge: "north", offsetM: 0, toDistrict: "oke-fia" }],
  places: [], doors: [], yards: [], trees: [],
  lots: [{ x: 20, z: 20, w: 8, d: 8, archetype: "compound" }],
};
const target: DistrictLayout = {
  ...source, slug: "oke-fia",
  exits: [{ id: "south", edge: "south", offsetM: 0, toDistrict: "old-garage" }],
};

describe("district world infrastructure", () => {
  it("resolves reciprocal exits with sufficient clearance", () => {
    expect(resolveDistrictConnection(source, source.exits[0]!, target, 3)?.widthM).toBe(12);
    expect(resolveDistrictConnection(source, source.exits[0]!, target, 13)).toBeNull();
  });

  it("rejects missing or ambiguous return exits", () => {
    expect(resolveDistrictConnection(source, source.exits[0]!, { ...target, exits: [] }, 3)).toBeNull();
    expect(resolveDistrictConnection(source, source.exits[0]!, {
      ...target, exits: [...target.exits, { ...target.exits[0]!, id: "second" }],
    }, 3)).toBeNull();
  });

  it("rejects a return exit away from its road", () => {
    expect(resolveDistrictConnection(source, source.exits[0]!, {
      ...target, exits: [{ ...target.exits[0]!, offsetM: 40 }],
    }, 3)).toBeNull();
  });

  it("checks the full movement segment and district bounds", () => {
    const clear = createDistrictClearance(source, 1);
    expect(clear({ x: 0, z: 0 }, { x: 0, z: 40 })).toBe(true);
    expect(clear({ x: 10, z: 20 }, { x: 30, z: 20 })).toBe(false);
    expect(clear({ x: 0, z: 0 }, { x: 150, z: 0 })).toBe(false);
    expect(clear({ x: NaN, z: 0 }, { x: 0, z: 0 })).toBe(false);
  });

  it("round trips coordinates without changing the scale", () => {
    const frame = districtMapFrame("olaiya-junction", 2);
    const point = { x: 18, z: -30 };
    expect(mapToDistrictMetres(districtMetresToMap(point, frame), frame)).toEqual(point);
    expect(() => districtMapFrame("olaiya-junction", 0)).toThrow();
  });

  it("keeps Baruwa as a street rather than a landmark", () => {
    expect(namedDistrictStreets("ogo-oluwa").map((street) => street.id)).toContain("baruwa-street");
    expect(districtLandmarks("ogo-oluwa").some((landmark) => landmark.id === "baruwa-street")).toBe(false);
    expect(resolveDistrictStreet(source, "baruwa-street")).toBeNull();
    expect(resolveDistrictStreet({ ...source, slug: "ogo-oluwa" }, "baruwa-street")?.road).toBeNull();
  });

  it("rejects invalid building density settings", () => {
    expect(() => validateDistrictBlueprint({
      ...source, vegetation: { spacing: 20, limit: 12 },
      buildings: { spacing: 20, width: 30, depth: 10, commercialRadius: 40 },
    })).toThrow("Invalid building configuration");
  });
});
