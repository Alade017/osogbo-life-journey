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
  it("uses the assigned job's configured shift instead of the generic worker timetable", () => {
    const worker = generated.find((npc) => npc.category === "worker")!;
    const employed = {
      ...worker,
      employment: {
        jobId: "job-1", jobSlug: "configured-job", jobTitle: "Configured Job", salary: 4200,
        locationId: "location-1", locationSlug: "oja-oba", placeSlug: "market-stall",
        districtId: "oja-oba", landmarkId: "oja-oba-market",
        shiftStartHour: 9, shiftEndHour: 16, durationMinutes: 240,
      },
    };
    const blocks = populationRoutine(employed, 0)!;
    expect(blocks.find((block) => block.activity === "work")).toMatchObject({ start: 540, end: 780 });
    expect(populationActivityAt(employed, { day: 1, weekday: 0, hour: 10, minute: 0 })?.activity).toBe("work");
    expect(populationActivityAt(employed, { day: 1, weekday: 0, hour: 16, minute: 10 })?.activity).toBe("commute");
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
