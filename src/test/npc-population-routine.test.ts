import { describe, expect, it } from "vitest";
import { NPC_POPULATION } from "@/game/npc-population";
import {
  populationRoutine,
  populationActivityAt,
  populationVisibleAtHome,
} from "@/game/npc-population-routine";

describe("generated NPC routines", () => {
  const generated = NPC_POPULATION.filter((npc) => npc.source === "generated");
  it("covers every minute of each weekday without overlaps or gaps", () => {
    for (const npc of generated)
      for (let weekday = 0; weekday < 7; weekday++) {
        const blocks = populationRoutine(npc, weekday)!;
        expect(blocks[0]?.start).toBe(0);
        expect(blocks.at(-1)?.end).toBe(1440);
        blocks.forEach((block, index) => {
          expect(block.end).toBeGreaterThan(block.start);
          if (index > 0) expect(block.start).toBe(blocks[index - 1]?.end);
        });
      }
  });
  it("preserves authored behavior and distinguishes weekdays and weekends", () => {
    for (const npc of NPC_POPULATION.filter((npc) => npc.source !== "generated")) {
      expect(populationRoutine(npc, 0)).toBeUndefined();
    }
    const student = generated.find((npc) => npc.category === "student")!;
    expect(
      populationActivityAt(student, { day: 1, weekday: 0, hour: 10, minute: 0 })?.activity,
    ).toBe("study");
    expect(
      populationActivityAt(student, { day: 6, weekday: 5, hour: 10, minute: 0 })?.activity,
    ).toBe("shop");
  });
  it("resolves stable activity from the game clock and excludes sleeping NPCs outdoors", () => {
    for (const npc of generated) {
      const time = { day: 1, weekday: 0, hour: 2, minute: 0 };
      expect(populationActivityAt(npc, time)?.activity).toBe("sleep");
      expect(populationVisibleAtHome(npc, time)).toBe(false);
      expect(populationActivityAt(npc, time)).toEqual(populationActivityAt(npc, time));
    }
  });
});
