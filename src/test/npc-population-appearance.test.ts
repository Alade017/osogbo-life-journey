import { describe, expect, it } from "vitest";
import { buildNpcPopulation, NPC_POPULATION } from "@/game/npc-population";
import { populationAppearance } from "@/game/npc-population-appearance";
import { normalizeAvatarAppearance } from "@/game/avatar-appearance";

describe("population appearance", () => {
  it("produces stable, clothed appearances using supported avatar indices", () => {
    for (const npc of buildNpcPopulation(500)) {
      const look = populationAppearance(npc);
      expect(populationAppearance(npc)).toEqual(look);
      expect(look.appearance).toEqual(normalizeAvatarAppearance(look.appearance, look.gender));
      expect(look.appearance.clothed).toBe(true);
      expect(look.appearance.headwear).toBe(0);
    }
  });

  it("provides both model genders and varied appearances", () => {
    const looks = NPC_POPULATION.map(populationAppearance);
    expect(new Set(looks.map((look) => look.gender)).size).toBe(2);
    expect(new Set(looks.map((look) => JSON.stringify(look))).size).toBeGreaterThan(80);
  });

  it("preserves appearance when population expands and uses consistent workwear", () => {
    expect(buildNpcPopulation(500).slice(0, 100).map(populationAppearance)).toEqual(
      NPC_POPULATION.map(populationAppearance),
    );
    for (const npc of NPC_POPULATION.filter((npc) => npc.category === "transport")) {
      expect(populationAppearance(npc).appearance).toMatchObject({
        outfit: 1,
        bottoms: 1,
        shoes: 0,
      });
    }
  });
});
