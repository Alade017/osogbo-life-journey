import { describe, expect, it } from "vitest";
import { createDistrictLayout, validateDistrictBlueprint, type DistrictBlueprint } from "@/game/districts/create-district-layout";
import { registeredDistricts, districtSlugForMapId } from "@/game/districts/district-registry";
import { OLAIYA_JUNCTION } from "@/game/districts/olaiya-junction";
import { districtLandmarks } from "@/game/districts/district-map-data";
import { overlaps, pointOnRoad, roadOverlapsRect, roadRect, roadWithinDistrict } from "@/game/districts/district-layout";

const blueprint: DistrictBlueprint = {
  slug: "old-garage",
  name: "Test district",
  sizeM: 300,
  roads: [
    { id: "h", axis: "horizontal", offsetM: 0, widthM: 12, kind: "street" },
    { id: "v", axis: "vertical", offsetM: 0, widthM: 12, kind: "street" },
  ],
  places: [{ id: "shop", label: "Test shop", kind: "shop", x: 30, z: 15, w: 8, d: 8, access: { x: 30, z: 3 } }],
  doors: [],
  exits: [{ id: "north", edge: "north", offsetM: 0, toDistrict: "oke-fia" }],
  vegetation: { spacing: 20, limit: 12 },
};

describe("district construction", () => {
  it("registers ten unique map identities and normalizes Olaiya", () => {
    const districts = registeredDistricts();
    expect(districts).toHaveLength(10);
    expect(new Set(districts.map((district) => district.mapId)).size).toBe(10);
    expect(districtSlugForMapId("olaiya")).toBe("olaiya-junction");
    expect(districtSlugForMapId("unknown")).toBeNull();
  });

  it("rejects invalid size and duplicate road IDs", () => {
    expect(() => validateDistrictBlueprint({ ...blueprint, sizeM: 0 })).toThrow();
    expect(() => validateDistrictBlueprint({ ...blueprint, roads: [...blueprint.roads, blueprint.roads[0]!] })).toThrow();
  });

  it("rejects a building on a road and an inaccessible landmark", () => {
    const place = blueprint.places[0]!;
    expect(() => validateDistrictBlueprint({ ...blueprint, places: [{ ...place, z: 0 }] })).toThrow();
    expect(() => validateDistrictBlueprint({ ...blueprint, places: [{ ...place, access: { x: 30, z: 40 } }] })).toThrow();
  });

  it("rejects an exit that does not align with a road", () => {
    expect(() => validateDistrictBlueprint({ ...blueprint, exits: [{ ...blueprint.exits[0]!, offsetM: 50 }] })).toThrow();
  });

  it("keeps Olaiya's blueprint road corridors inside the district and retains its named nodes", () => {
    expect(OLAIYA_JUNCTION.roads.map((road) => road.name)).toEqual(
      expect.arrayContaining([
        "Gbongan–Osogbo Road",
        "MDS Road",
        "Alekunwodo Road",
        "Ikirun Road",
      ]),
    );
    expect(OLAIYA_JUNCTION.roads.every((road) => roadWithinDistrict(road, OLAIYA_JUNCTION.sizeM))).toBe(true);
    for (const place of OLAIYA_JUNCTION.places) {
      expect(
        OLAIYA_JUNCTION.roads.some((road) =>
          pointOnRoad(road, OLAIYA_JUNCTION.sizeM, place.access),
        ),
      ).toBe(true);
    }
    const mapLandmarks = districtLandmarks("olaiya-junction");
    expect(OLAIYA_JUNCTION.places.map((place) => place.id).sort()).toEqual(
      mapLandmarks.filter((landmark) => landmark.id !== "olaiya-central").map((landmark) => landmark.id).sort(),
    );
    expect(OLAIYA_JUNCTION.places.some((place) => place.id === "olaiya-central")).toBe(false);
    for (const place of OLAIYA_JUNCTION.places) {
      const mapLandmark = mapLandmarks.find((landmark) => landmark.id === place.id);
      expect(mapLandmark?.label).toBe(place.label);
    }
  });

  it("uses the same rotated road frame for point access and footprint clearance", () => {
    const diagonal = {
      id: "diagonal",
      axis: "horizontal" as const,
      offsetM: 0,
      widthM: 12,
      kind: "arterial" as const,
      angleRad: Math.PI / 6,
    };
    expect(pointOnRoad(diagonal, 300, { x: 35, z: 20 })).toBe(true);
    expect(pointOnRoad(diagonal, 300, { x: 35, z: -20 })).toBe(false);
    expect(roadOverlapsRect(diagonal, 300, { x: 35, z: 20, w: 8, d: 8 })).toBe(true);
    expect(roadOverlapsRect(diagonal, 300, { x: 35, z: -20, w: 8, d: 8 })).toBe(false);
    expect(roadRect(diagonal, 300).w).toBeGreaterThan(roadRect(diagonal, 300).d);
    expect(roadWithinDistrict(diagonal, 300)).toBe(true);
  });

  it("generates stable lots, yards and vegetation without blocking roads", () => {
    const layout = createDistrictLayout(blueprint);
    expect(layout.lots.length).toBeGreaterThan(0);
    expect(createDistrictLayout(blueprint)).toEqual(layout);
    for (const rect of [...layout.lots, ...layout.yards]) {
      expect(layout.roads.some((road) => overlaps(rect, roadRect(road, layout.sizeM)))).toBe(false);
    }
  });
});
