import { describe, expect, it } from "vitest";
import { NPC_PURCHASABLE_HOUSE_TYPES } from "@/game/npc-population-housing";
import {
  npcResidentialInteriorLayout,
  npcResidentialRestStation,
  npcResidentialRestStationForFixture,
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
      expect(layout?.placements.every((placement) =>
        placement.item_id === "starter-bed" || placement.item_id === "starter-seat",
      )).toBe(true);
      expect(layout?.placements.map((placement) => placement.slot)).toEqual(
        layout?.fixtures.map((fixture) => fixture.slotId),
      );
    }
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
});
