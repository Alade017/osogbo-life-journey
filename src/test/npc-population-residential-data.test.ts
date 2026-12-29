import { describe, expect, it } from "vitest";
import type { NeighborhoodArea } from "@/game/neighborhood-model";
import {
  parseNpcResidentialSceneRecord,
  parseNpcResidentialSceneRecords,
  matchNpcResidentialSceneRecordsToArea,
  toNpcResidentialPortal,
  toNpcResidentialRestStations,
} from "@/game/npc-population-residential-data";
import { resolveNpcResidentialSceneAdapters } from "@/game/npc-population-residential-adapter";

const base = {
  residence_id: "residence-1",
  household_id: "household-1",
  lot_id: "lot-1",
  compound_id: "olaiya:neighborhood-a:compound-1",
  location_id: "location-1",
  district_id: "olaiya",
  scene_slug: "neighborhood-a",
  obstacle_id: "compound-1",
  house_type_id: "duplex",
  property_id: "property-1",
  fixtures: [
    {
      id: "fixture-bed",
      item_id: "bed-item",
      slot_id: "bed",
      fixture_kind: "bed",
      category: "furniture",
      art_key: "bed",
      slot_type: "bed",
      access_mode: "private",
      floor: 0,
      x_percent: 24,
      y_percent: 66,
      approach_x_percent: 28,
      approach_y_percent: 62,
      rotation_deg: 0,
      facing_deg: 180,
    },
    {
      id: "fixture-seat",
      item_id: "seat-item",
      slot_id: "seat",
      fixture_kind: "seat",
      category: "furniture",
      art_key: "seat",
      slot_type: "seat",
      access_mode: "shared",
      floor: 0,
      x_percent: 55,
      y_percent: 71,
      approach_x_percent: 52,
      approach_y_percent: 68,
      rotation_deg: 90,
      facing_deg: 90,
    },
  ],
  authorized_npc_ids: ["npc-1", "npc-2"],
};

describe("NPC residential database scene data", () => {
  it("normalizes a verified residence, furniture placements, and authorized residents", () => {
    const result = parseNpcResidentialSceneRecord(base);
    expect(result).not.toBeNull();
    expect(result).toMatchObject({
      residenceId: "residence-1",
      compoundId: "olaiya:neighborhood-a:compound-1",
      districtId: "olaiya",
      houseTypeId: "duplex",
      authorizedNpcIds: ["npc-1", "npc-2"],
    });
    expect(result?.placements).toHaveLength(2);
    expect(result?.placements[0]).toMatchObject({
      id: "fixture-bed",
      item_id: "bed-item",
      slot: "bed",
      category: "furniture",
      slot_type: "bed",
      floor: 0,
    });
  });

  it("rejects a compound whose canonical id does not match its location tuple", () => {
    expect(parseNpcResidentialSceneRecord({
      ...base,
      compound_id: "olaiya:other-scene:compound-1",
    })).toBeNull();
  });

  it("rejects fixtures without a real catalogue slot or matching fixture type", () => {
    expect(parseNpcResidentialSceneRecord({
      ...base,
      fixtures: [{ ...base.fixtures[0], slot_id: "not-a-slot" }],
    })).toBeNull();
    expect(parseNpcResidentialSceneRecord({
      ...base,
      fixtures: [{ ...base.fixtures[0], fixture_kind: "bed", slot_type: "seat" }],
    })).toBeNull();
  });

  it("rejects duplicate fixtures, invalid floors, and malformed access lists", () => {
    expect(parseNpcResidentialSceneRecord({
      ...base,
      fixtures: [base.fixtures[0], base.fixtures[0]],
    })).toBeNull();
    expect(parseNpcResidentialSceneRecord({
      ...base,
      fixtures: [{ ...base.fixtures[0], floor: 2 }],
    })).toBeNull();
    expect(parseNpcResidentialSceneRecord({
      ...base,
      authorized_npc_ids: ["npc-1", "npc-1"],
    })).toBeNull();
  });

  it("requires an authorized private bed and a usable seat before mounting a residence", () => {
    expect(parseNpcResidentialSceneRecord({
      ...base,
      fixtures: [base.fixtures[1]],
    })).toBeNull();
    expect(parseNpcResidentialSceneRecord({
      ...base,
      fixtures: [{ ...base.fixtures[0], access_mode: "shared" }, base.fixtures[1]],
    })).toBeNull();
    expect(parseNpcResidentialSceneRecord({
      ...base,
      authorized_npc_ids: [],
    })).toBeNull();
  });

  it("does not treat upstairs furniture as reachable through the ground-floor portal", () => {
    const upstairsBed = { ...base.fixtures[0], floor: 1 };
    expect(parseNpcResidentialSceneRecord({
      ...base,
      fixtures: [upstairsBed, base.fixtures[1]],
    })).toBeNull();

    const record = parseNpcResidentialSceneRecord({
      ...base,
      fixtures: [base.fixtures[0], base.fixtures[1], {
        ...base.fixtures[0],
        id: "upstairs-bed",
        slot_id: "bed",
        floor: 1,
      }],
    });
    expect(record).not.toBeNull();
    expect(toNpcResidentialRestStations(record!)).toHaveLength(2);
    expect(record?.placements).toHaveLength(3);
  });

  it("builds rest stations from authored fixture coordinates and resident access", () => {
    const record = parseNpcResidentialSceneRecord(base)!;
    const stations = toNpcResidentialRestStations(record);
    expect(stations).toHaveLength(2);
    expect(stations.map((station) => station.kind)).toEqual(["bed", "seat"]);
    expect(stations[0]).toMatchObject({
      id: "fixture-bed",
      residenceId: "residence-1",
      access: "private",
      authorizedNpcIds: ["npc-1", "npc-2"],
      scene: { kind: "district", districtId: "olaiya", locationSlug: null, landmarkId: null },
    });
    expect(stations[0]!.anchor.every(Number.isFinite)).toBe(true);
    expect(stations[0]!.approach.every(Number.isFinite)).toBe(true);
  });

  it("builds portals only when the neighbourhood adapter supplies real gate geometry", () => {
    const record = parseNpcResidentialSceneRecord(base)!;
    const portal = toNpcResidentialPortal(record, {
      gate: { x: 12, y: 24 },
      courtyardApproach: { x: 12, y: 28 },
      interiorThreshold: [1, 0.06, -2],
    });
    expect(portal).toMatchObject({
      residenceId: "residence-1",
      compoundId: "olaiya:neighborhood-a:compound-1",
      householdId: "household-1",
      lotId: "lot-1",
      districtId: "olaiya",
      sceneSlug: "neighborhood-a",
      houseTypeId: "duplex",
      floor: 0,
      restStation: { id: "fixture-bed", authorizedNpcIds: ["npc-1", "npc-2"] },
    });
    expect(toNpcResidentialPortal(record, {
      gate: { x: Number.NaN, y: 24 },
      courtyardApproach: { x: 12, y: 28 },
      interiorThreshold: [1, 0.06, -2],
    })).toBeNull();
  });


  it("resolves a validated residence against the live compound and scene transform", () => {
    const record = parseNpcResidentialSceneRecord(base)!;
    const area: NeighborhoodArea = {
      slug: "neighborhood-a",
      districtId: "olaiya",
      name: "Residential adapter test",
      objects: [],
      roads: [{
        id: "residential-road",
        axis: "horizontal",
        offset: 220,
        width: 24,
        type: "street",
        start: 200,
        end: 280,
      }],
      obstacles: [{
        id: "compound-1",
        kind: "compound",
        residential: true,
        x: 240,
        y: 160,
        width: 72,
        height: 72,
      }],
      style: {
        ground: 0, grid: 0, road: 0, paving: 0, marking: 0,
        verticalRoad: { x: 320, width: 72 },
        horizontalRoad: { y: 300, height: 72 },
      },
    };
    const adapters = resolveNpcResidentialSceneAdapters({
      records: [record],
      area,
      sceneUnit: 0.0375,
      route: (from, to) => [from, to],
      toWorldPoint: (x, y) => [x * 0.0375, 0.06, -y * 0.0375],
    });

    expect(adapters).toHaveLength(1);
    expect(adapters[0]).toMatchObject({
      compoundId: "olaiya:neighborhood-a:compound-1",
      portal: {
        residenceId: "residence-1",
        compoundId: "olaiya:neighborhood-a:compound-1",
        gate: { x: 240, y: 196 },
        courtyardApproach: { x: 240, y: 224 },
        interiorThreshold: [
          adapters[0]!.access.entrance.x * 0.0375,
          0.06,
          -adapters[0]!.access.entrance.y * 0.0375,
        ],
      },
    });
    expect(adapters[0]?.roadsideRoute.at(-1)).toEqual(adapters[0]?.access.courtyardApproach);
    expect(adapters[0]?.gateRoute.at(-1)).toEqual(adapters[0]?.access.gate);
    expect(adapters[0]?.restStations.map((station) => station.kind)).toEqual(["bed", "seat"]);

    expect(resolveNpcResidentialSceneAdapters({
      records: [record],
      area,
      sceneUnit: 0.0375,
      route: () => null,
      toWorldPoint: (x, y) => [x * 0.0375, 0.06, -y * 0.0375],
    })).toEqual([]);
    expect(resolveNpcResidentialSceneAdapters({
      records: [record],
      area,
      sceneUnit: 0.0375,
      route: (_from, to) => [{ x: 0, y: 0 }, to],
      toWorldPoint: (x, y) => [x * 0.0375, 0.06, -y * 0.0375],
    })).toEqual([]);
  });

  it("does not resolve records for another scene or a compound without verified frontage", () => {
    const record = parseNpcResidentialSceneRecord(base)!;
    const area: NeighborhoodArea = {
      slug: "different-scene",
      districtId: "olaiya",
      name: "Different scene",
      objects: [],
      roads: [],
      obstacles: [{
        id: "compound-1",
        kind: "compound",
        residential: true,
        x: 240,
        y: 160,
        width: 72,
        height: 72,
      }],
      style: {
        ground: 0, grid: 0, road: 0, paving: 0, marking: 0,
        verticalRoad: { x: 320, width: 72 },
        horizontalRoad: { y: 300, height: 72 },
      },
    };
    expect(resolveNpcResidentialSceneAdapters({
      records: [record],
      area,
      sceneUnit: 0.0375,
      route: (from, to) => [from, to],
      toWorldPoint: (x, y) => [x, 0, y],
    })).toEqual([]);
  });

  it("drops invalid rows and every record involved in a duplicate residence or compound", () => {
    const records = parseNpcResidentialSceneRecords([
      base,
      { ...base, residence_id: "residence-2" },
      { ...base, residence_id: "invalid", compound_id: "wrong" },
    ]);
    expect(records).toHaveLength(0);
  });

  it("rejects conflicting household, lot, property, and NPC ownership across residences", () => {
    const second = {
      ...base,
      residence_id: "residence-2",
      household_id: "household-2",
      lot_id: "lot-2",
      compound_id: "olaiya:neighborhood-a:compound-2",
      obstacle_id: "compound-2",
      property_id: "property-2",
      authorized_npc_ids: ["npc-3"],
    };
    const conflicts = [
      { ...second, household_id: base.household_id },
      { ...second, lot_id: base.lot_id },
      { ...second, property_id: base.property_id },
      { ...second, authorized_npc_ids: ["npc-1"] },
    ];

    for (const conflict of conflicts) {
      expect(parseNpcResidentialSceneRecords([base, conflict])).toHaveLength(0);
    }
  });
});
