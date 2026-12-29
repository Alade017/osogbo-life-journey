import { describe, expect, it } from "vitest";
import { CITY_CENTRE_AREA, OKE_FIA_AREA, neighborhoodAreaForLocation, neighborhoodAreaForSlug, type NeighborhoodArea } from "@/game/neighborhood-model";
import { residentialCompoundsForArea, residentialCompoundAccessGeometry, planResidentialHomeAssignments } from "@/game/npc-population-residences";
import {
  RESIDENTIAL_COMPOUND_HOUSE_WIDTH_RATIO,
  RESIDENTIAL_NPC_DOOR_CENTER_RATIO,
  residentialCompoundCollisionFootprints,
  residentialCompoundDoorLayout,
} from "@/game/neighborhood-geometry";
import { buildNpcPopulation } from "@/game/npc-population";
import { townAnchorForSlug, townDistrictForNeighborhoodSlug, townNeighborhoodArea } from "@/game/town-neighborhood";
import town from "@/data/osogbo-town.json";

const style: NeighborhoodArea["style"] = {
  ground: 0, grid: 0, road: 0, paving: 0, marking: 0,
  verticalRoad: { x: 320, width: 72 },
  horizontalRoad: { y: 300, height: 72 },
};

describe("district residential compound registry", () => {
  it("resolves all ten canonical district scene slugs to their exact district identity", () => {
    expect(town.districts).toHaveLength(10);
    for (const district of town.districts) {
      const sceneSlug = district.neighborhoodSlug;
      expect(townDistrictForNeighborhoodSlug(sceneSlug)?.id).toBe(district.id);
      const area = neighborhoodAreaForLocation({
        slug: sceneSlug,
        name: district.name,
      });
      expect(area.slug).toBe(sceneSlug);
      expect(area.districtId).toBe(district.id);
      expect(neighborhoodAreaForSlug(sceneSlug).districtId).toBe(district.id);
    }
  });

  it("exposes verified residential plots in district scenes where the source layout contains them", () => {
    for (const district of town.districts) {
      const area = neighborhoodAreaForLocation({
        slug: district.neighborhoodSlug,
        name: district.name,
      });
      const compounds = residentialCompoundsForArea(area);
      // Each district has five active residential listings in the property catalogue.
      // A scene is not ready for listing backfill unless it exposes at least five distinct,
      // road-accessible residential compounds; merely finding one plot is insufficient.
      expect(compounds.length, district.id).toBeGreaterThanOrEqual(5);
      expect(compounds.every((compound) => compound.frontage !== null), district.id).toBe(true);
      expect(compounds.every((compound) => compound.roadsideApproach !== null), district.id).toBe(true);
      expect(new Set(compounds.map((compound) => compound.id)).size, district.id)
        .toBe(compounds.length);
      expect(compounds.every((compound) => compound.districtId === district.id)).toBe(true);
      expect(compounds.every((compound) => compound.sceneSlug === district.neighborhoodSlug)).toBe(true);
    }
  });

  it("registers five Olaiya NPC plots with clear footprints and approaches on existing roads", () => {
    const compounds = residentialCompoundsForArea(CITY_CENTRE_AREA);
    expect(compounds).toHaveLength(5);
    expect(new Set(compounds.map((compound) => compound.id)).size).toBe(5);
    const residentialObstacles = (CITY_CENTRE_AREA.obstacles ?? []).filter(
      (obstacle) => obstacle.kind === "compound" && obstacle.residential === true,
    );
    const overlaps = (
      a: { x: number; y: number; width: number; height: number },
      b: { x: number; y: number; width: number; height: number },
      clearance = 0,
    ) =>
      Math.abs(a.x - b.x) < (a.width + b.width) / 2 + clearance &&
      Math.abs(a.y - b.y) < (a.height + b.height) / 2 + clearance;
    for (const compoundObstacle of residentialObstacles) {
      for (const road of CITY_CENTRE_AREA.roads ?? []) {
        const roadRect = road.axis === "horizontal"
          ? { x: 800, y: road.offset, width: 1600, height: road.width }
          : { x: road.offset, y: 600, width: road.width, height: 1200 };
        expect(overlaps(compoundObstacle, roadRect, 8)).toBe(false);
      }
      for (const other of CITY_CENTRE_AREA.obstacles ?? []) {
        if (other.id === compoundObstacle.id) continue;
        expect(overlaps(compoundObstacle, other)).toBe(false);
      }
    }
    for (let index = 0; index < residentialObstacles.length; index += 1) {
      for (const other of residentialObstacles.slice(index + 1)) {
        expect(overlaps(residentialObstacles[index]!, other)).toBe(false);
      }
    }
    for (const compound of compounds) {
      expect(compound.districtId).toBe("olaiya");
      expect(compound.sceneSlug).toBe("city-centre");
      expect(compound.footprint.width).toBeGreaterThanOrEqual(5.6 / 0.0375);
      expect(compound.footprint.depth).toBeGreaterThanOrEqual(5.7 / 0.0375);
      expect(compound.frontage?.axis).toBe("horizontal");
      expect(compound.roadsideApproach).not.toBeNull();
      const approach = compound.roadsideApproach!;
      expect((CITY_CENTRE_AREA.roads ?? []).some((road) =>
        road.axis === "horizontal" &&
        Math.abs(approach.y - road.offset) <= road.width / 2
      )).toBe(true);
      expect((CITY_CENTRE_AREA.obstacles ?? []).some((other) =>
        other.id !== compound.obstacleId &&
        Math.abs(approach.x - other.x) < other.width / 2 &&
        Math.abs(approach.y - other.y) < other.height / 2
      )).toBe(false);
    }
  });

  it("registers the fifteen authored Oke-Fia estate house plots as residential compounds", () => {
    const compounds = residentialCompoundsForArea(OKE_FIA_AREA);
    expect(compounds).toHaveLength(15);
    expect(compounds.every((compound) => compound.districtId === "oke-fia")).toBe(true);
    expect(compounds.every((compound) => compound.sceneSlug === "oke-fia")).toBe(true);
    expect(compounds.every((compound) => compound.frontage !== null)).toBe(true);
    expect(compounds.every((compound) => compound.roadsideApproach !== null)).toBe(true);
    expect(new Set(compounds.map((compound) => compound.id)).size).toBe(15);
  });


  it("exposes explicitly classified compound footprints with stable district identities", () => {
    const area: NeighborhoodArea = {
      slug: "community-clinic",
      districtId: "isale-aro",
      name: "Community Clinic neighbourhood",
      objects: [],
      roads: [{ id: "residential-road", axis: "horizontal", offset: 220, width: 24, type: "street" }],
      obstacles: [
        { id: "district-house-12", kind: "compound", residential: true, x: 240, y: 160, width: 72, height: 72 },
        { id: "unclassified", kind: "compound", x: 320, y: 160, width: 40, height: 40 },
        { id: "invalid", kind: "compound", residential: true, x: Number.NaN, y: 0, width: 40, height: 40 },
        { id: "street-tree", kind: "tree", x: 320, y: 220, width: 20, height: 20 },
      ],
      style,
    };
    const first = residentialCompoundsForArea(area);
    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({
      id: "isale-aro:community-clinic:district-house-12",
      districtId: "isale-aro",
      sceneSlug: "community-clinic",
      obstacleId: "district-house-12",
      roadsideApproach: { x: 240, y: 220 },
      frontage: { axis: "horizontal", side: 1 },
      houseTypeId: null,
    });
    expect(residentialCompoundsForArea(area)).toEqual(first);
  });

  it("resolves gate, courtyard approach, and NPC door from the same rendered compound geometry", () => {
    const area: NeighborhoodArea = {
      slug: "compound-geometry",
      districtId: "isale-aro",
      name: "Compound geometry",
      objects: [],
      roads: [
        { id: "south-road", axis: "horizontal", offset: 220, width: 24, type: "street", start: 200, end: 280 },
        { id: "north-road", axis: "horizontal", offset: 100, width: 24, type: "street", start: 320, end: 400 },
      ],
      obstacles: [
        { id: "north-facing", kind: "compound", residential: true, x: 240, y: 160, width: 72, height: 72 },
        { id: "south-facing", kind: "compound", residential: true, x: 360, y: 160, width: 72, height: 72 },
      ],
      style,
    };
    const compounds = residentialCompoundsForArea(area);
    const forward = residentialCompoundAccessGeometry(compounds[0]!, 0.0375);
    expect(forward).not.toBeNull();
    expect(forward?.gate).toEqual({ x: 240, y: 196 });
    expect(forward?.entrance.x).toBeCloseTo(
      240 + 72 * RESIDENTIAL_COMPOUND_HOUSE_WIDTH_RATIO * RESIDENTIAL_NPC_DOOR_CENTER_RATIO,
    );
    expect(forward?.entrance.y).toBeCloseTo(160 + 0.26 / 0.0375);

    const reversed = residentialCompoundAccessGeometry(compounds[1]!, 0.0375);
    expect(reversed).not.toBeNull();
    expect(reversed?.gate).toEqual({ x: 360, y: 124 });
    expect(reversed?.entrance.x).toBeCloseTo(
      360 - 72 * RESIDENTIAL_COMPOUND_HOUSE_WIDTH_RATIO * RESIDENTIAL_NPC_DOOR_CENTER_RATIO,
    );
    expect(reversed?.entrance.y).toBeCloseTo(160 - 0.26 / 0.0375);
    expect(residentialCompoundAccessGeometry(compounds[0]!, 0)).toBeNull();
  });

  it("leaves roadside approach absent when no road graph is authored", () => {
    const area: NeighborhoodArea = {
      slug: "no-road-access", districtId: "isale-aro", name: "No road access",
      objects: [], roads: [],
      obstacles: [{ id: "isolated-home", kind: "compound", residential: true, x: 100, y: 100, width: 48, height: 38 }],
      style,
    };
    expect(residentialCompoundsForArea(area)[0]?.roadsideApproach).toBeNull();
  });

  it("rejects road segments that do not span the compound frontage", () => {
    const area: NeighborhoodArea = {
      slug: "short-road", districtId: "isale-aro", name: "Short road", objects: [],
      roads: [{ id: "short-road", axis: "horizontal", offset: 100, width: 24, type: "street", start: 0, end: 80 }],
      obstacles: [{ id: "isolated-home", kind: "compound", residential: true, x: 240, y: 160, width: 48, height: 38 }],
      style,
    };
    expect(residentialCompoundsForArea(area)[0]?.roadsideApproach).toBeNull();
  });

  it("rejects approach candidates blocked by another obstacle", () => {
    const area: NeighborhoodArea = {
      slug: "blocked-approach", districtId: "isale-aro", name: "Blocked approach", objects: [],
      roads: [{ id: "residential-road", axis: "horizontal", offset: 220, width: 24, type: "street" }],
      obstacles: [
        { id: "home", kind: "compound", residential: true, x: 240, y: 160, width: 72, height: 72 },
        { id: "blocking-wall", kind: "wall", x: 240, y: 210, width: 20, height: 40 },
      ],
      style,
    };
    expect(residentialCompoundsForArea(area)[0]?.roadsideApproach).toBeNull();
  });

  it("does not infer district identity for unmapped or unknown districts", () => {
    const area: NeighborhoodArea = {
      slug: "unmapped-location", name: "Unmapped location", objects: [],
      obstacles: [{ id: "compound-1", kind: "compound", x: 100, y: 100, width: 48, height: 38 }],
      style,
    };
    expect(residentialCompoundsForArea(area)).toEqual([]);
    expect(residentialCompoundsForArea({ ...area, districtId: "not-a-real-district" })).toEqual([]);
  });

  it("carries town district identity into generated neighbourhoods", () => {
    const anchor = townAnchorForSlug("community-clinic");
    expect(anchor?.districtId).toBe("isale-aro");
    expect(anchor).not.toBeNull();
    expect(townNeighborhoodArea(anchor!).districtId).toBe("isale-aro");
  });

  it("assigns generated residents deterministically only to path-verified compounds", () => {
    const area: NeighborhoodArea = {
      slug: "isale-aro", districtId: "isale-aro", name: "Isale Aro",
      objects: [{ id: "npc-anchor", name: "NPC anchor", kind: "npc", x: 40, y: 40 }],
      roads: [{ id: "road", axis: "horizontal", offset: 220, width: 24, type: "street" }],
      obstacles: [
        { id: "house-a", kind: "compound", residential: true, x: 240, y: 160, width: 72, height: 72 },
        { id: "house-b", kind: "compound", residential: true, x: 360, y: 160, width: 72, height: 72 },
      ],
      style,
    };
    const residents = buildNpcPopulation().filter((npc) =>
      npc.source === "generated" && npc.homeDistrictId === "isale-aro",
    );
    const route = (from: {x:number;y:number}, to: {x:number;y:number}) =>
      to.x < 300 ? [from, to] : null;
    const sceneUnit = 0.0375;
    const assignments = planResidentialHomeAssignments(residents, area, route, sceneUnit);
    expect(assignments.length).toBe(residents.length);
    expect(assignments.every((item) => item.compoundId.endsWith("house-a"))).toBe(true);
    expect(assignments.every((item) => item.entranceIndex === 0)).toBe(true);
    expect(assignments.every((item) => item.entrance.x === 240 + 72 * RESIDENTIAL_COMPOUND_HOUSE_WIDTH_RATIO * RESIDENTIAL_NPC_DOOR_CENTER_RATIO && item.entrance.y === 160 + 0.26 / sceneUnit)).toBe(true);
    expect(new Set(assignments.map((item) => `${item.entrance.x}:${item.entrance.y}`)).size).toBe(1);
    expect(assignments.every((item) => Math.hypot(item.approach.x - item.entrance.x, item.approach.y - item.entrance.y) > 0)).toBe(true);
    expect(planResidentialHomeAssignments(residents, area, route, sceneUnit)).toEqual(assignments);

    // A reachable roadside approach must not assign a home when the compound's
    // gate-to-door segment is blocked or cannot be verified by the pathfinder.
    const roadsideOnlyRoute = (from: { x: number; y: number }, to: { x: number; y: number }) =>
      from.x === 40 && from.y === 40 ? [from, to] : null;
    expect(planResidentialHomeAssignments(
      residents, area, roadsideOnlyRoute, sceneUnit,
    )).toEqual([]);
    const preferred = new Map([[residents[0]!.id, "isale-aro:isale-aro:house-b"]]);
    const purchasedAssignment = planResidentialHomeAssignments(
      residents, area, (_from, to) => [{ x: 40, y: 40 }, to], sceneUnit, preferred,
    );
    expect(purchasedAssignment.find((item) => item.npcId === residents[0]!.id)?.compoundId)
      .toBe("isale-aro:isale-aro:house-b");
    expect(purchasedAssignment.filter((item) => item.npcId === residents[0]!.id)).toHaveLength(1);
    expect(planResidentialHomeAssignments(
      residents, area, () => null, sceneUnit, preferred,
    ).some((item) => item.npcId === residents[0]!.id)).toBe(false);
    expect(planResidentialHomeAssignments(residents, area, () => null, sceneUnit)).toEqual([]);
    const wrongOriginRoute = (_from: { x: number; y: number }, to: { x: number; y: number }) =>
      [{ x: 999, y: 999 }, to];
    expect(planResidentialHomeAssignments(residents, area, wrongOriginRoute, sceneUnit)).toEqual([]);
    expect(planResidentialHomeAssignments(residents, area, route, 0)).toEqual([]);
    expect(planResidentialHomeAssignments(
      residents.map((npc) => ({ ...npc, homeDistrictId: "oke-fia" as const })),
      area,
      route,
      sceneUnit,
    )).toEqual([]);
  });
});


describe("residential compound doorway collision", () => {
  const sceneUnit = 0.0375;
  const isBlocked = (
    rectangles: readonly { left: number; top: number; width: number; height: number }[],
    x: number,
    y: number,
  ) => rectangles.some((rect) =>
    x >= rect.left && x <= rect.left + rect.width &&
    y >= rect.top && y <= rect.top + rect.height,
  );

  it.each([1, -1] as const)("keeps the gate and both doorways open for frontage side %s", (frontageSide) => {
    const origin = { x: 240, y: 160 };
    const houseWidth = 72 * sceneUnit * RESIDENTIAL_COMPOUND_HOUSE_WIDTH_RATIO;
    const doors = residentialCompoundDoorLayout(houseWidth);
    const playerDoorLayout = doors.find((door) => door.kind === "player")!;
    const npcDoorLayout = doors.find((door) => door.kind === "npc")!;
    const rectangles = residentialCompoundCollisionFootprints({
      ...origin,
      width: 72 * sceneUnit,
      depth: 72 * sceneUnit,
      sceneUnit,
      frontageSide,
    });
    const npcDoor = {
      x: origin.x + frontageSide * (npcDoorLayout.center / sceneUnit),
      y: origin.y + frontageSide * (0.15 / sceneUnit),
    };
    const playerDoor = {
      x: origin.x + frontageSide * (playerDoorLayout.center / sceneUnit),
      y: origin.y + frontageSide * (0.15 / sceneUnit),
    };
    const gate = {
      x: origin.x,
      y: origin.y + frontageSide * (72 / 2 - 0.1 / sceneUnit),
    };
    const doorLeaf = {
      x: origin.x + frontageSide * (
        (npcDoorLayout.center - npcDoorLayout.width / 2 + 0.025) / sceneUnit
      ),
      y: origin.y + frontageSide * (
        (0.26 - npcDoorLayout.width / 2) / sceneUnit
      ),
    };
    const wallBetweenDoors = {
      x: origin.x + frontageSide * (
        (playerDoorLayout.center + playerDoorLayout.width / 2 +
          npcDoorLayout.center - npcDoorLayout.width / 2) / (2 * sceneUnit)
      ),
      y: npcDoor.y,
    };

    expect(rectangles.length).toBeGreaterThan(8);
    expect(isBlocked(rectangles, npcDoor.x, npcDoor.y)).toBe(false);
    expect(isBlocked(rectangles, playerDoor.x, playerDoor.y)).toBe(false);
    expect(isBlocked(rectangles, gate.x, gate.y)).toBe(false);
    expect(isBlocked(rectangles, doorLeaf.x, doorLeaf.y)).toBe(true);
    expect(isBlocked(rectangles, wallBetweenDoors.x, wallBetweenDoors.y)).toBe(true);
    expect(isBlocked(
      rectangles,
      origin.x + frontageSide * (0.6 / sceneUnit),
      origin.y + frontageSide * (1.25 / sceneUnit),
    )).toBe(true);
  });

  it("rejects invalid scene scales and dimensions", () => {
    expect(residentialCompoundCollisionFootprints({
      x: 0, y: 0, width: 72, depth: 72, sceneUnit: 0, frontageSide: 1,
    })).toEqual([]);
    expect(residentialCompoundCollisionFootprints({
      x: 0, y: 0, width: Number.NaN, depth: 72, sceneUnit, frontageSide: 1,
    })).toEqual([]);
  });
});
