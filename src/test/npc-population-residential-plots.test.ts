import { describe, expect, it } from "vitest";
import type { DistrictLayout } from "@/game/districts/district-layout";
import { createDefaultNpcHouseholdState } from "@/game/npc-population-households";
import { NPC_POPULATION } from "@/game/npc-population";
import { allocateNpcHouseholdsToDistrictLots } from "@/game/npc-population-residential-plots";

function districtLayout(slug: DistrictLayout["slug"], compoundCount: number): DistrictLayout {
  return {
    slug,
    name: slug,
    sizeM: 300,
    roads: [],
    places: [],
    doors: [],
    exits: [],
    lots: Array.from({ length: compoundCount }, (_, index) => ({
      archetype: "compound" as const,
      x: index * 30,
      z: 0,
      w: 22,
      d: 16,
    })),
    yards: [],
    trees: [],
  };
}

describe("NPC household district-lot allocation", () => {
  const state = createDefaultNpcHouseholdState(NPC_POPULATION);

  it("assigns households only to existing compound lots in their canonical district", () => {
    const representedDistricts = [...new Set(state.households.map((household) => household.districtId))];
    const sources = representedDistricts.map((districtId, index) => ({
      districtId,
      layout: districtLayout(
        (["olaiya-junction", "oke-fia", "old-garage", "oja-oba", "ogo-oluwa",
          "abere-ring-road", "ota-efun-testing-ground", "riverside", "isale-aro", "oke-baale"] as const)[index]!,
        state.households.filter((household) => household.districtId === districtId).length,
      ),
    }));
    const result = allocateNpcHouseholdsToDistrictLots(state, sources);
    expect(result.unassignedHouseholdIds).toEqual([]);
    expect(result.assignments).toHaveLength(state.households.length);
    expect(new Set(result.assignments.map((item) => item.lotId)).size).toBe(result.assignments.length);
    expect(result.assignments.every((item) => item.ownerType === "npc-household")).toBe(true);
    expect(result.assignments.every((item) =>
      item.lot.archetype === "compound" &&
      state.households.some((household) => household.id === item.householdId &&
        household.districtId === item.districtId && household.residenceId === item.residenceId),
    )).toBe(true);
  });

  it("leaves households unassigned when the authored district layout is missing or too small", () => {
    const districtId = state.households[0]!.districtId;
    const households = state.households.filter((household) => household.districtId === districtId);
    const result = allocateNpcHouseholdsToDistrictLots(state, [{
      districtId,
      layout: districtLayout("olaiya-junction", Math.max(0, households.length - 1)),
    }]);
    expect(result.assignments).toEqual([]);
    expect(result.unassignedHouseholdIds).toEqual(households.map((household) => household.id).sort());
  });


  it("uses the authored Olaiya district layout and leaves other districts unplaced", async () => {
    const { OLAIYA_JUNCTION } = await import("@/game/districts/olaiya-junction");
    const result = allocateNpcHouseholdsToDistrictLots(state, [
      { districtId: "olaiya", layout: OLAIYA_JUNCTION },
    ]);
    const olaiyaHouseholds = state.households.filter((household) => household.districtId === "olaiya");
    expect(result.assignments).toHaveLength(olaiyaHouseholds.length);
    expect(result.assignments.every((item) =>
      OLAIYA_JUNCTION.lots.some((lot) => lot.archetype === "compound" &&
        lot.x === item.lot.x && lot.z === item.lot.z && lot.w === item.lot.w && lot.d === item.lot.d),
    )).toBe(true);
    expect(result.unassignedHouseholdIds).toHaveLength(
      state.households.length - olaiyaHouseholds.length,
    );
  });

  it("rejects ambiguous duplicate district sources instead of choosing one", () => {
    const districtId = state.households[0]!.districtId;
    const source = { districtId, layout: districtLayout("olaiya-junction", 20) };
    const result = allocateNpcHouseholdsToDistrictLots(state, [source, source]);
    expect(result.assignments).toEqual([]);
    expect(result.unassignedHouseholdIds).toEqual(state.households.map((household) => household.id).sort());
  });
});
