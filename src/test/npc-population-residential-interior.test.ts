import { describe, expect, it } from "vitest";
import { NPC_PURCHASABLE_HOUSE_TYPES } from "@/game/npc-population-housing";
import {
  npcResidentialInteriorLayout,
  npcResidentialRestStation,
  npcResidentialRestStationForFixture,
  npcResidentialSanitationStationForFixture,
  npcResidentialCookingStationForFixture,
  npcResidentialPortalForAssignment,
  npcResidentialPlotRequirements,
  npcResidentialInteriorFurnitureObstacles,
  npcResidentialRoomPointToArea,
} from "@/game/npc-population-residential-interior";

const scene = {
  kind: "district",
  districtId: "olaiya",
  locationSlug: null,
  landmarkId: null,
} as const;

describe("NPC residential interior adapter", () => {
  it("uses the authored slots and existing starter furniture for all five purchasable house types", () => {
    for (const houseTypeId of NPC_PURCHASABLE_HOUSE_TYPES) {
      const layout = npcResidentialInteriorLayout({
        residenceId: `residence:${houseTypeId}`,
        districtId: "olaiya",
        houseTypeId,
      });
      expect(layout).not.toBeNull();
      expect(layout?.slots.length).toBeGreaterThan(0);
      expect(layout?.fixtures.some((fixture) => fixture.kind === "bed")).toBe(true);
      expect(layout?.fixtures.some((fixture) => fixture.kind === "seat")).toBe(true);
      expect(layout?.fixtures.some((fixture) => fixture.kind === "toilet")).toBe(true);
      expect(layout?.fixtures.some((fixture) => fixture.kind === "shower")).toBe(true);
      const stove = layout?.fixtures.find((fixture) => fixture.kind === "stove");
      expect(stove, `${houseTypeId} must use its authored kitchen slot`).toBeDefined();
      const cookingStation = layout && stove && npcResidentialCookingStationForFixture({
        layout, fixtureId: stove.id, scene, authorizedNpcIds: ["resident-1"],
      });
      expect(cookingStation, `${houseTypeId} stove must have a reachable approach`).not.toBeNull();
      expect(cookingStation?.furnitureType).toBe("stove");
      expect(cookingStation?.anchor.every(Number.isFinite)).toBe(true);
      expect(Number.isFinite(cookingStation?.facing)).toBe(true);
      expect(cookingStation?.approach.every(Number.isFinite)).toBe(true);
      const seat = layout?.fixtures.find((fixture) => fixture.kind === "seat");
      const diningStation = layout && seat && npcResidentialRestStationForFixture({
        layout, fixtureId: seat.id, scene, authorizedNpcIds: ["resident-1"],
      });
      expect(diningStation?.kind).toBe("seat");
      expect(diningStation?.access).toBe("shared");
      for (const fixture of layout?.fixtures.filter((item) =>
        item.kind === "toilet" || item.kind === "shower",
      ) ?? []) {
        const station = npcResidentialSanitationStationForFixture({
          layout: layout!,
          fixtureId: fixture.id,
          scene,
          authorizedNpcIds: ["resident-1"],
        });
        expect(station, `${houseTypeId} ${fixture.kind} must have a reachable approach`).not.toBeNull();
        expect(station?.approach.every(Number.isFinite)).toBe(true);
        expect(station?.anchor.every(Number.isFinite)).toBe(true);
      }
      expect(layout?.placements.every((placement) =>
        ["starter-bed", "starter-seat", "stove", "toilet", "shower"].includes(placement.item_id),
      )).toBe(true);
      expect(layout?.placements.map((placement) => placement.slot)).toEqual(
        layout?.fixtures.map((fixture) => fixture.slotId),
      );
    }
  });

  it("builds the compact NPC template without depending on the player housing catalogue", () => {
    const layout = npcResidentialInteriorLayout({
      residenceId: "generic-residence", districtId: "oke-fia", houseTypeId: "npc-standard",
    });
    expect(layout?.houseTypeId).toBe("npc-standard");
    expect(layout?.fixtures.map((fixture) => fixture.kind)).toEqual(["bed", "seat", "toilet", "shower"]);
    expect(layout?.placements.map((placement) => placement.item_id)).toEqual(["starter-bed", "starter-seat", "toilet", "shower"]);
    const toilet = layout?.fixtures.find((fixture) => fixture.kind === "toilet");
    const shower = layout?.fixtures.find((fixture) => fixture.kind === "shower");
    const toiletStation = layout && toilet && npcResidentialSanitationStationForFixture({ layout, fixtureId: toilet.id, scene: { ...scene, districtId: "oke-fia" }, authorizedNpcIds: ["resident-1"] });
    const showerStation = layout && shower && npcResidentialSanitationStationForFixture({ layout, fixtureId: shower.id, scene: { ...scene, districtId: "oke-fia" }, authorizedNpcIds: ["resident-1"] });
    expect(toiletStation).toMatchObject({ kind: "toilet", privateUse: true, residenceId: "generic-residence" });
    expect(showerStation).toMatchObject({ kind: "shower", privateUse: true, residenceId: "generic-residence" });
    expect(toiletStation?.anchor[1]).toBe(0.42);
    expect(showerStation?.anchor[1]).toBe(0.06);
    const bed = layout?.fixtures.find((fixture) => fixture.kind === "bed");
    expect(layout && bed && npcResidentialRestStationForFixture({
      layout, fixtureId: bed.id,
      scene: { ...scene, districtId: "oke-fia" }, authorizedNpcIds: ["resident-1"],
    })).not.toBeNull();
  });

  it("supports the existing shared-room accommodation without treating it as a purchasable house type", () => {
    const layout = npcResidentialInteriorLayout({
      residenceId: "shared-accommodation",
      districtId: "olaiya",
      houseTypeId: "shared-room",
    });
    expect(layout?.fixtures.filter((fixture) => fixture.kind === "bed")).toHaveLength(2);
  });

  it("rejects unknown types and incomplete residence identity", () => {
    expect(npcResidentialInteriorLayout({
      residenceId: "residence",
      districtId: "olaiya",
      houseTypeId: "unknown-house",
    })).toBeNull();
    expect(npcResidentialInteriorLayout({
      residenceId: " ",
      districtId: "olaiya",
      houseTypeId: "bungalow",
    })).toBeNull();
  });

  it("creates rest stations only from a real authored bed or seat fixture", () => {
    const layout = npcResidentialInteriorLayout({
      residenceId: "residence-1",
      districtId: "olaiya",
      houseTypeId: "bungalow",
    })!;
    const bed = layout.fixtures.find((fixture) => fixture.kind === "bed")!;
    const seat = layout.fixtures.find((fixture) => fixture.kind === "seat")!;
    const geometry = {
      approach: [1, 2] as const,
      anchor: [1, 0.06, 2] as const,
      facing: 0,
    };

    expect(npcResidentialRestStation({
      layout,
      fixtureId: bed.id,
      scene,
      authorizedNpcIds: ["resident-1", "resident-2"],
      geometry,
    })).toMatchObject({
      id: bed.id,
      residenceId: layout.residenceId,
      kind: "bed",
      access: "private",
      authorizedNpcIds: ["resident-1", "resident-2"],
    });
    expect(npcResidentialRestStation({
      layout,
      fixtureId: seat.id,
      scene,
      authorizedNpcIds: ["resident-1"],
      geometry,
    })).toMatchObject({ kind: "seat", access: "shared" });
  });

  it("derives a reachable rest approach from the authored house floorplan", () => {
    const layout = npcResidentialInteriorLayout({
      residenceId: "residence-approach",
      districtId: "olaiya",
      houseTypeId: "single-room",
    })!;
    const bed = layout.fixtures.find((fixture) => fixture.kind === "bed")!;
    const station = npcResidentialRestStationForFixture({
      layout,
      fixtureId: bed.id,
      scene,
      authorizedNpcIds: ["resident-1"],
    });
    expect(station).not.toBeNull();
    expect(station).toMatchObject({
      residenceId: layout.residenceId,
      kind: "bed",
      access: "private",
      authorizedNpcIds: ["resident-1"],
    });
    expect(station?.approach.every(Number.isFinite)).toBe(true);
    expect(station?.anchor.every(Number.isFinite)).toBe(true);
  });

  it("rejects mismatched districts, unknown fixtures, duplicate authorization and invalid geometry", () => {
    const layout = npcResidentialInteriorLayout({
      residenceId: "residence-1",
      districtId: "olaiya",
      houseTypeId: "duplex",
    })!;
    const fixture = layout.fixtures[0]!;
    const base = {
      layout,
      fixtureId: fixture.id,
      scene,
      authorizedNpcIds: ["resident-1"],
      geometry: {
        approach: [1, 2] as const,
        anchor: [1, 0.06, 2] as const,
        facing: 0,
      },
    };
    expect(npcResidentialRestStation({
      ...base,
      scene: { ...scene, districtId: "another-district" },
    })).toBeNull();
    expect(npcResidentialRestStation({
      ...base,
      fixtureId: "not-a-fixture",
    })).toBeNull();
    expect(npcResidentialRestStation({
      ...base,
      authorizedNpcIds: ["resident-1", "resident-1"],
    })).toBeNull();
    expect(npcResidentialRestStation({
      ...base,
      geometry: { ...base.geometry, anchor: [Number.NaN, 0, 0] },
    })).toBeNull();
  });

  it("calculates full-scale plot envelopes for every purchasable house type", () => {
    expect(npcResidentialPlotRequirements("single-room")).toEqual({
      width: 7.2,
      depth: 7.2,
    });
    expect(npcResidentialPlotRequirements("bungalow")).toEqual({
      width: 14.4,
      depth: 13.1,
    });
    expect(npcResidentialPlotRequirements("duplex")).toEqual({
      width: 14.4,
      depth: 13.1,
    });
    expect(npcResidentialPlotRequirements("npc-standard")).toEqual({ width: 5.6, depth: 5.7 });
    expect(npcResidentialPlotRequirements("unknown-house")).toBeNull();
  });

  it("creates a portal only for the exact purchased lot and reachable ground-floor home", async () => {
    const layout = npcResidentialInteriorLayout({
      residenceId: "residence-portal",
      districtId: "olaiya",
      houseTypeId: "npc-standard",
    })!;
    const assignment = {
      ownerType: "npc-household" as const,
      districtId: "olaiya",
      sceneSlug: "olaiya-scene",
      obstacleId: "compound-1",
      lotId: "neighborhood-residence:olaiya-scene:compound-1",
      householdId: "household-1",
      residenceId: "residence-portal",
      compoundId: "compound-1",
      memberNpcIds: ["resident-1"],
    };
    const property = {
      id: "npc-property:neighborhood-residence:olaiya-scene:compound-1",
      ownerType: "npc-household" as const,
      householdId: "household-1",
      lotId: assignment.lotId,
      districtId: "olaiya",
      houseTypeId: "npc-standard" as const,
      purchasePriceMinor: 100,
      purchasedAtMinute: 1,
    };
    const obstacle = {
      id: "compound-1",
      kind: "compound" as const,
      residentialOwnership: "assignable" as const,
      x: 100,
      y: 100,
      width: 5.6,
      height: 5.7,
    };
    const base = {
      assignment,
      property,
      obstacle,
      layout,
      areaBounds: { left: 0, top: 0, width: 300, height: 300 },
      neighborhoodUnit: 1,
    };

    const portal = npcResidentialPortalForAssignment(base);
    expect(portal).not.toBeNull();
    expect(portal).toMatchObject({
      residenceId: assignment.residenceId,
      householdId: assignment.householdId,
      lotId: assignment.lotId,
      districtId: assignment.districtId,
      sceneSlug: assignment.sceneSlug,
      obstacleId: obstacle.id,
      floor: 0,
      restStation: { residenceId: assignment.residenceId },
      sanitationStations: [
        { kind: "toilet", residenceId: assignment.residenceId },
        { kind: "shower", residenceId: assignment.residenceId },
      ],
      cookingStations: [{ residenceId: assignment.residenceId, furnitureType: "stove" }],
      diningStations: [{ residenceId: assignment.residenceId, kind: "seat", access: "shared" }],
    });
    expect(portal?.interiorThreshold.every(Number.isFinite)).toBe(true);
    expect(portal?.exteriorDoorway).toMatchObject({ x: obstacle.x, width: 1.12 });
    expect(portal?.roomTransform.rotationY).toBe(Math.PI);
    // A 180° Y rotation maps the room's rear threshold to a point 0.6 m inside
    // the south-facing exterior doorway, rather than leaving a disconnected entrance.
    expect(
      (portal?.roomTransform.position[2] ?? 0) - (portal?.interiorThreshold[2] ?? 0),
    ).toBeCloseTo((portal?.exteriorDoorway.y ?? 0) - obstacle.y - 0.6, 5);
    expect(
      (portal?.roomTransform.position[0] ?? 0) - (portal?.interiorThreshold[0] ?? 0),
    ).toBeCloseTo(0, 5);
    const transformedThreshold = portal && npcResidentialRoomPointToArea({
      portal,
      obstacle,
      neighborhoodUnit: 1,
      localX: portal.interiorThreshold[0],
      localZ: portal.interiorThreshold[2],
    });
    expect(transformedThreshold?.x).toBeCloseTo(obstacle.x, 5);
    expect(transformedThreshold?.y).toBeCloseTo(
      (portal?.exteriorDoorway.y ?? 0) - 0.6,
      5,
    );
    expect(npcResidentialInteriorFurnitureObstacles(layout).length).toBeGreaterThan(0);

    // Existing generated district compounds are substantially smaller than the authored
    // full-scale house plus courtyard and must not expose a residential portal.
    expect(npcResidentialPortalForAssignment({
      ...base,
      obstacle: { ...obstacle, width: 138, height: 82 },
      neighborhoodUnit: 0.0375,
    })).toBeNull();
    expect(npcResidentialPortalForAssignment({
      ...base,
      obstacle: { ...obstacle, width: 80, height: 6 },
    })).toBeNull();

    expect(npcResidentialPortalForAssignment({
      ...base,
      property: { ...property, lotId: "another-lot" },
    })).toBeNull();
    expect(npcResidentialPortalForAssignment({
      ...base,
      obstacle: { ...obstacle, residentialOwnership: "protected" },
    })).toBeNull();
    expect(npcResidentialPortalForAssignment({
      ...base,
      areaBounds: { left: 0, top: 0, width: 10, height: 10 },
    })).toBeNull();
    expect(npcResidentialPortalForAssignment({
      ...base,
      assignment: { ...assignment, districtId: "another-district" },
    })).toBeNull();
  });
});
