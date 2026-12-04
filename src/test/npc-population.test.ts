import { describe, expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import { NPC_CATALOG } from "@/lib/npc-simulation";
import { NEIGHBORHOOD_ZONE_NPCS } from "@/game/neighborhood-interactions";
import {
  buildNpcPopulation,
  findPopulationNpc,
  NPC_POPULATION,
  populationForDistrict,
  populationForNeighborhood,
} from "@/game/npc-population";

describe("shared NPC population registry", () => {
  it("includes 100 unique identities, including every authored NPC exactly once", () => {
    expect(NPC_POPULATION).toHaveLength(100);
    expect(new Set(NPC_POPULATION.map((npc) => npc.id)).size).toBe(100);
    for (const npc of [...NPC_CATALOG, ...NEIGHBORHOOD_ZONE_NPCS]) {
      expect(findPopulationNpc(npc.id)?.name).toBe(npc.name);
    }
  });

  it("retains original social location identifiers", () => {
    for (const npc of NPC_CATALOG) {
      expect(findPopulationNpc(npc.id)).toMatchObject({
        source: "social",
        legacyHomeSlug: npc.homeSlug,
        legacyWorkSlug: npc.workSlug,
      });
    }
  });

  it("generates stable identities and extends to 500 without replacing earlier records", () => {
    expect(buildNpcPopulation()).toEqual(NPC_POPULATION);
    const expanded = buildNpcPopulation(500);
    expect(expanded).toHaveLength(500);
    expect(new Set(expanded.map((npc) => npc.id)).size).toBe(500);
    expect(expanded.slice(0, 100)).toEqual(NPC_POPULATION);
  });

  it("assigns generated residents only to authored districts", () => {
    const districts = new Set(town.districts.map((district) => district.id));
    const generated = NPC_POPULATION.filter((npc) => npc.source === "generated");
    for (const npc of generated) {
      expect(npc.homeDistrictId).not.toBeNull();
      expect(districts.has(npc.homeDistrictId!)).toBe(true);
    }
    expect(town.districts.flatMap((district) => populationForDistrict(district.id))).toHaveLength(
      generated.length,
    );
  });

  it("weights generated population and assigns each identity to only one canonical scene", () => {
    expect(populationForDistrict("ogo-oluwa").length).toBeGreaterThan(
      populationForDistrict("riverside").length,
    );
    const scenes = town.districts.map((district) =>
      district.id === "olaiya" ? "city-centre" : district.id,
    );
    const identities = scenes.flatMap((slug) => populationForNeighborhood(slug) ?? []);
    expect(identities).toHaveLength(
      NPC_POPULATION.filter((npc) => npc.source === "generated").length,
    );
    expect(new Set(identities.map((npc) => npc.id)).size).toBe(identities.length);
    expect(populationForNeighborhood("olaiya")).toBeUndefined();
    expect(populationForNeighborhood("osun-mall")).toBeUndefined();
  });

  it("rejects invalid population sizes", () => {
    for (const size of [-1, 0, 1.5, 501, NaN]) {
      expect(() => buildNpcPopulation(size)).toThrow(RangeError);
    }
  });
});
