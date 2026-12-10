import { describe, expect, it } from "vitest";
import { NPC_POPULATION } from "@/game/npc-population";
import { createDefaultNpcHouseholdState } from "@/game/npc-population-households";
import { npcResidentialCompoundLayouts, npcResidentialCompoundNavigation } from "@/game/npc-population-residential-layout";

describe("NPC residential compound layouts", () => {
  const state = createDefaultNpcHouseholdState(NPC_POPULATION);
  const layouts = npcResidentialCompoundLayouts(state);

  it("creates one distinct compound scene for each represented district", () => {
    const districts = new Set(NPC_POPULATION
      .filter((npc) => npc.source === "generated")
      .map((npc) => npc.homeDistrictId));
    expect(layouts).toHaveLength(districts.size);
    expect(new Set(layouts.map((layout) => layout.scene.locationSlug)).size).toBe(layouts.length);
    expect(layouts.every((layout) => layout.scene.kind === "district" &&
      layout.scene.districtId === layout.districtId &&
      layout.scene.locationSlug === `npc-residential:${layout.districtId}`)).toBe(true);
  });

  it("allocates every household residence exactly once inside its district compound", () => {
    const residenceIds = layouts.flatMap((layout) =>
      layout.households.map((household) => household.residenceId));
    expect(residenceIds).toHaveLength(state.residences.length);
    expect(new Set(residenceIds).size).toBe(residenceIds.length);
    for (const layout of layouts) {
      expect(layout.households.every((household) =>
        state.households.find((item) => item.id === household.householdId)?.districtId === layout.districtId,
      )).toBe(true);
      expect(layout.width).toBeGreaterThan(0);
      expect(layout.depth).toBeGreaterThan(0);
    }
  });

  it("creates one private bed per resident and a shared seat restricted to compound residents", () => {
    for (const layout of layouts) {
      const beds = layout.restStations.filter((station) => station.kind === "bed");
      const seats = layout.restStations.filter((station) => station.kind === "seat");
      const members = layout.households.flatMap((household) => household.memberNpcIds);
      expect(beds).toHaveLength(members.length);
      expect(new Set(beds.flatMap((station) => station.authorizedNpcIds)).size).toBe(members.length);
      expect(beds.every((station) => station.access === "private" &&
        station.authorizedNpcIds.length === 1 &&
        station.scene.locationSlug === layout.scene.locationSlug)).toBe(true);
      expect(seats).toHaveLength(1);
      expect(seats[0]?.access).toBe("shared");
      expect(seats[0]?.authorizedNpcIds.slice().sort()).toEqual(members.slice().sort());
    }
  });

  it("routes from the compound gate to every authorized bed and shared seat", () => {
    for (const layout of layouts) {
      const navigation = npcResidentialCompoundNavigation(layout);
      expect(navigation.canWalk(navigation.spawn)).toBe(true);
      for (const station of layout.restStations) {
        expect(navigation.canWalk(station.approach)).toBe(true);
        const path = navigation.route(navigation.spawn, station.approach);
        expect(path?.length).toBeGreaterThan(0);
        expect(path?.every(navigation.canWalk)).toBe(true);
      }
    }
  });

  it("fails closed for unknown compounds and invalidates station ownership across scenes", () => {
    expect(npcResidentialCompoundLayouts({ ...state, compounds: [] })).toEqual([]);
    const layout = layouts[0]!;
    expect(layout.restStations.every((station) => station.residenceId === layout.compoundId ||
      state.residences.some((residence) => residence.id === station.residenceId &&
        residence.compoundId === layout.compoundId))).toBe(true);
  });
});
