import { describe, expect, it } from "vitest";
import { residentialCompoundsForArea } from "@/game/npc-population-residences";
import type { NeighborhoodArea } from "@/game/neighborhood-model";
import { townAnchorForSlug, townNeighborhoodArea } from "@/game/town-neighborhood";

describe("district residential compound registry", () => {
  it("exposes existing compound footprints with stable district-scoped identities", () => {
    const area: NeighborhoodArea = {
      slug: "community-clinic",
      districtId: "isale-aro",
      name: "Community Clinic neighbourhood",
      objects: [],
      roads: [{ id: "residential-road", axis: "vertical", offset: 120, width: 24, type: "street" }],
      obstacles: [
        { id: "district-house-12", kind: "compound", residential: true, x: 240, y: 160, width: 72, height: 72 },
        { id: "unclassified", kind: "compound", x: 320, y: 160, width: 40, height: 40 },
        { id: "invalid", kind: "compound", residential: true, x: Number.NaN, y: 0, width: 40, height: 40 },
        { id: "street-tree", kind: "tree", x: 320, y: 220, width: 20, height: 20 },
      ],
      style: {
        ground: 0, grid: 0, road: 0, paving: 0, marking: 0,
        verticalRoad: { x: 320, width: 72 },
        horizontalRoad: { y: 300, height: 72 },
      },
    };
    const first = residentialCompoundsForArea(area);
    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({
      id: "isale-aro:community-clinic:district-house-12",
      districtId: "isale-aro",
      sceneSlug: "community-clinic",
      obstacleId: "district-house-12",
      roadsideApproach: { x: 204, y: 160 },
      houseTypeId: null,
    });
    expect(residentialCompoundsForArea(area)).toEqual(first);
  });

  it("leaves the roadside approach absent when no road graph is authored", () => {
    const area: NeighborhoodArea = {
      slug: "no-road-access",
      districtId: "isale-aro",
      name: "No road access",
      objects: [],
      roads: [],
      obstacles: [
        { id: "isolated-home", kind: "compound", residential: true, x: 100, y: 100, width: 48, height: 38 },
      ],
      style: {
        ground: 0, grid: 0, road: 0, paving: 0, marking: 0,
        verticalRoad: { x: 320, width: 72 },
        horizontalRoad: { y: 300, height: 72 },
      },
    };
    expect(residentialCompoundsForArea(area)[0]?.roadsideApproach).toBeNull();
  });

  it("does not infer a district for a location without authored district metadata", () => {
    const area: NeighborhoodArea = {
      slug: "unmapped-location",
      name: "Unmapped location",
      objects: [],
      obstacles: [
        { id: "compound-1", kind: "compound", x: 100, y: 100, width: 48, height: 38 },
      ],
      style: {
        ground: 0, grid: 0, road: 0, paving: 0, marking: 0,
        verticalRoad: { x: 320, width: 72 },
        horizontalRoad: { y: 300, height: 72 },
      },
    };
    expect(residentialCompoundsForArea(area)).toEqual([]);
  });
  it("carries the town map's district identity into the generated neighbourhood", () => {
    const anchor = townAnchorForSlug("community-clinic");
    expect(anchor?.districtId).toBe("isale-aro");
    expect(anchor).not.toBeNull();
    expect(townNeighborhoodArea(anchor!).districtId).toBe("isale-aro");
  });

  it("rejects an unknown district instead of treating it as a real district", () => {
    const area: NeighborhoodArea = {
      slug: "bad-district",
      districtId: "not-a-real-district",
      name: "Invalid district",
      objects: [],
      obstacles: [
        { id: "compound-1", kind: "compound", x: 100, y: 100, width: 48, height: 38 },
      ],
      style: {
        ground: 0, grid: 0, road: 0, paving: 0, marking: 0,
        verticalRoad: { x: 320, width: 72 },
        horizontalRoad: { y: 300, height: 72 },
      },
    };
    expect(residentialCompoundsForArea(area)).toEqual([]);
  });

});
