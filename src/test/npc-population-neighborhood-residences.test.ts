import { describe, expect, it } from "vitest";
import type { NeighborhoodArea } from "@/game/neighborhood-model";
import {
  neighborhoodAssignableCompoundFootprints,
  neighborhoodAssignableCompoundGateApproach,
} from "@/game/neighborhood-geometry";
import { neighborhoodNpcPathWithFallback } from "@/game/neighborhood-npc-layout";
import { createDefaultNpcHouseholdState } from "@/game/npc-population-households";
import { NPC_POPULATION } from "@/game/npc-population";
import {
  allocateNpcHouseholdsToNeighborhoodCompounds,
  neighborhoodCompoundSourcesForLocations,
} from "@/game/npc-population-neighborhood-residences";

function area(
  slug: string,
  obstacles: NonNullable<NeighborhoodArea["obstacles"]>,
  environment?: NeighborhoodArea["environment"],
): NeighborhoodArea {
  return {
    slug,
    name: slug,
    objects: [],
    obstacles,
    roads: [],
    paths: [],
    style: {
      ground: 0,
      grid: 0,
      road: 0,
      paving: 0,
      marking: 0,
      verticalRoad: { x: 0, width: 0 },
      horizontalRoad: { y: 0, height: 0 },
    },
    ...(environment ? { environment } : {}),
  };
}

describe("NPC neighborhood residence allocation", () => {
  const state = createDefaultNpcHouseholdState(NPC_POPULATION);

  it("allocates only to visible, existing compound obstacles in the household district", () => {
    const districtId = state.households[0]!.districtId;
    const households = state.households.filter((household) => household.districtId === districtId);
    const subset = { ...state, households };
    const sources = [
      {
        districtId,
        area: area("district-a", [
          { id: "compound-a", kind: "compound", residentialOwnership: "assignable", x: 100, y: 100, width: 48, height: 38 },
          { id: "not-a-home", kind: "shop", x: 200, y: 100, width: 48, height: 38 },
          { id: "managed-home", kind: "compound", residentialOwnership: "assignable", visualManaged: true, x: 300, y: 100, width: 48, height: 38 },
          { id: "protected-home", kind: "compound", x: 400, y: 100, width: 48, height: 38 },
        ]),
      },
      {
        districtId,
        area: area("district-b", [
          { id: "compound-b", kind: "compound", residentialOwnership: "assignable", x: 100, y: 100, width: 48, height: 38 },
        ]),
      },
    ];
    const result = allocateNpcHouseholdsToNeighborhoodCompounds(subset, sources);
    expect(result.assignments).toHaveLength(Math.min(households.length, 2));
    expect(result.assignments.every((assignment) =>
      ["compound-a", "compound-b"].includes(assignment.obstacleId),
    )).toBe(true);
    expect(result.assignments.every((assignment) =>
      state.residences.find((residence) => residence.id === assignment.residenceId)?.compoundId ===
        assignment.compoundId,
    )).toBe(true);
    expect(new Set(result.assignments.map((assignment) => assignment.lotId)).size)
      .toBe(result.assignments.length);
    expect(result.unassignedHouseholdIds).toHaveLength(
      Math.max(0, households.length - 2),
    );
  });

  it("excludes compound obstacles covered by an environment model", () => {
    const districtId = state.households[0]!.districtId;
    const households = state.households.filter((household) => household.districtId === districtId);
    const result = allocateNpcHouseholdsToNeighborhoodCompounds(
      { ...state, households },
      [{
        districtId,
        area: area("covered-scene", [
          { id: "inside-model", kind: "compound", residentialOwnership: "assignable", x: 50, y: 50, width: 40, height: 40 },
        ], { url: "/environment.glb", x: 50, y: 50, width: 100, height: 100 }),
      }],
    );
    expect(result.assignments).toEqual([]);
    expect(result.unassignedHouseholdIds).toEqual(households.map((household) => household.id).sort());
  });

  it("does not allocate the same scene obstacle to two different districts", () => {
    const first = state.households[0]!;
    const second = state.households.find((household) => household.districtId !== first.districtId)!;
    const subset = {
      ...state,
      households: [first, second],
    };
    const sharedArea = area("shared-scene", [
      { id: "shared-compound", kind: "compound", residentialOwnership: "assignable", x: 100, y: 100, width: 48, height: 38 },
    ]);
    const result = allocateNpcHouseholdsToNeighborhoodCompounds(subset, [
      { districtId: first.districtId, area: sharedArea },
      { districtId: second.districtId, area: sharedArea },
    ]);
    expect(result.assignments).toEqual([]);
    expect(result.unassignedHouseholdIds.sort()).toEqual([first.id, second.id].sort());
  });

  it("resolves generated locations through the same neighborhood area builder", () => {
    const sources = neighborhoodCompoundSourcesForLocations([{
      id: "test-location",
      slug: "business-district",
      name: "NPC Residence Test Area",
      map_x: 50,
      map_y: 50,
      is_active: true,
    }]);
    expect(sources).toHaveLength(1);
    expect(sources[0]!.area.obstacles?.some((obstacle) =>
      obstacle.kind === "compound" && obstacle.residentialOwnership === "assignable",
    )).toBe(true);
  });

  it("does not assign an unmapped location to Olaiya by fallback", () => {
    const sources = neighborhoodCompoundSourcesForLocations([{
      id: "unmapped-location",
      slug: "unmapped-location",
      name: "Unmapped Location",
      map_x: 50,
      map_y: 50,
      is_active: true,
    }]);
    expect(sources).toEqual([]);
  });

  it("leaves every household unassigned when no live scene supplies a compound", () => {
    const result = allocateNpcHouseholdsToNeighborhoodCompounds(state, []);
    expect(result.assignments).toEqual([]);
    expect(result.unassignedHouseholdIds).toHaveLength(state.households.length);
  });
});


describe("NPC residence compound access geometry", () => {
  it("keeps the rendered south gate open while retaining solid house collision", () => {
    const obstacle = { x: 0, y: 0, width: 80, height: 60 };
    const footprints = neighborhoodAssignableCompoundFootprints(obstacle, 1);
    expect(footprints).toHaveLength(6);
    const gatePoint = { x: 0, y: 30 };
    expect(footprints.some((rect) =>
      gatePoint.x >= rect.left && gatePoint.x <= rect.left + rect.width &&
      gatePoint.y >= rect.top && gatePoint.y <= rect.top + rect.height,
    )).toBe(false);
    expect(footprints.some((rect) =>
      rect.left <= 0 && rect.left + rect.width >= 0 &&
      rect.top <= -15 && rect.top + rect.height >= -15,
    )).toBe(true);
  });

  it("allows a route through the gate into the courtyard without routing through the house", () => {
    const obstacle = { x: 0, y: 0, width: 80, height: 60 };
    const blockers = neighborhoodAssignableCompoundFootprints(obstacle, 1);
    const route = neighborhoodNpcPathWithFallback(
      { x: 0, y: 42 },
      { x: 0, y: 15 },
      blockers,
      { left: -100, top: -100, width: 200, height: 200 },
      [],
      1,
    );
    expect(route).not.toBeNull();
    expect(route?.some((point) => point.y < 30 && point.y > 0)).toBe(true);
    expect(route?.some((point) => point.y < 0)).toBe(false);
  });

  it("resolves the assigned household target to the courtyard behind its own gate", () => {
    const obstacle = { x: 12, y: 24, width: 80, height: 60 };
    const approach = neighborhoodAssignableCompoundGateApproach(obstacle, 1);
    expect(approach).not.toBeNull();
    expect(approach?.x).toBe(obstacle.x);
    expect(approach?.y).toBeGreaterThan(obstacle.y);
    expect(approach?.y).toBeLessThan(obstacle.y + obstacle.height / 2);
    const route = neighborhoodNpcPathWithFallback(
      { x: obstacle.x, y: obstacle.y + obstacle.height / 2 + 12 },
      approach!,
      neighborhoodAssignableCompoundFootprints(obstacle, 1),
      { left: -100, top: -100, width: 240, height: 240 },
      [],
      1,
    );
    expect(route).not.toBeNull();
  });

  it("rejects invalid scales and dimensions", () => {
    expect(neighborhoodAssignableCompoundFootprints(
      { x: 0, y: 0, width: 80, height: 60 }, 0,
    )).toEqual([]);
  });
});
