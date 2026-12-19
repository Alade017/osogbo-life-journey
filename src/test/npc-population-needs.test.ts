import { describe, expect, it } from "vitest";
import { NPC_POPULATION } from "@/game/npc-population";
import { advanceNpcNeeds, decideNpcActivity, initialNpcNeeds } from "@/game/npc-population-needs";

const npc = NPC_POPULATION.find((npc) => npc.source === "generated" && npc.category === "worker")!;
const time = { day: 1, weekday: 0, hour: 10, minute: 0 };
describe("NPC needs and decisions", () => {
  it("initializes deterministic bounded needs", () => {
    for (const npc of NPC_POPULATION) {
      const needs = initialNpcNeeds(npc);
      expect(initialNpcNeeds(npc)).toEqual(needs);
      for (const value of Object.values(needs)) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(100);
      }
    }
  });
  it("recovers only performed activities and clamps values", () => {
    const needs = { ...initialNpcNeeds(npc), hunger: 95, energy: 50 };
    // Meal hunger recovery is applied once by the verified consumption transaction.
    expect(advanceNpcNeeds(needs, "eat", 15).hunger).toBeLessThan(95);
    expect(advanceNpcNeeds(needs, null, 15).hunger).toBeLessThan(95);
    expect(advanceNpcNeeds(needs, "sleep", 15).energy).toBeGreaterThan(50);
    expect(advanceNpcNeeds(needs, null, -1)).toBe(needs);
    expect(advanceNpcNeeds(needs, null, 999)).toEqual(advanceNpcNeeds(needs, null, 15));
  });
  it("prioritizes critical health and allows higher priority interruptions", () => {
    const needs = { ...initialNpcNeeds(npc), hunger: 10 };
    const eating = decideNpcActivity(npc, needs, time)!;
    expect(eating.reason).toBe("hunger");
    expect(decideNpcActivity(npc, { ...needs, health: 10 }, time, eating)?.activity).toBe(
      "medical-care",
    );
  });
  it("holds a need override until recovery and minimum duration, then resumes schedule", () => {
    const needs = { ...initialNpcNeeds(npc), hunger: 10 };
    const eating = decideNpcActivity(npc, needs, time)!;
    expect(decideNpcActivity(npc, { ...needs, hunger: 40 }, { ...time, minute: 20 }, eating)).toBe(
      eating,
    );
    expect(decideNpcActivity(npc, { ...needs, hunger: 90 }, { ...time, minute: 5 }, eating)).toBe(
      eating,
    );
    expect(
      decideNpcActivity(npc, { ...needs, hunger: 90 }, { ...time, minute: 20 }, eating)?.activity,
    ).toBe("work");
  });
  it("does not override authored social NPCs", () => {
    const authored = NPC_POPULATION.find((npc) => npc.source === "social")!;
    expect(decideNpcActivity(authored, initialNpcNeeds(authored), time)).toBeUndefined();
  });
});

describe("NPC rest and sleep intentions", () => {
  const needs = { ...initialNpcNeeds(npc), health: 95, hunger: 90, bladder: 90, energy: 10 };
  const night = { ...time, hour: 2, minute: 0 };
  it("requests rest at critical daytime energy and sleep during the night", () => {
    expect(decideNpcActivity(npc, needs, time)).toMatchObject({ activity: "rest", place: "home", reason: "energy" });
    expect(decideNpcActivity(npc, needs, night)).toMatchObject({ activity: "sleep", place: "home", reason: "energy" });
  });
  it("transitions an ongoing exhaustion override into scheduled sleep without restarting its timer", () => {
    const rest = decideNpcActivity(npc, needs, time)!;
    const later = { ...time, hour: 23, minute: 30 };
    const sleep = decideNpcActivity(npc, needs, later, rest);
    expect(sleep).toEqual({ ...rest, activity: "sleep" });
  });
  it("resumes the schedule only after the existing energy recovery threshold and minimum duration", () => {
    const rest = decideNpcActivity(npc, needs, time)!;
    expect(decideNpcActivity(npc, { ...needs, energy: 64 }, { ...time, minute: 20 }, rest)).toBe(rest);
    expect(decideNpcActivity(npc, { ...needs, energy: 65 }, { ...time, minute: 5 }, rest)).toBe(rest);
    expect(decideNpcActivity(npc, { ...needs, energy: 65 }, { ...time, minute: 20 }, rest)?.activity).toBe("work");
  });
  it("keeps sleep intent across midnight and permits higher-priority interruptions", () => {
    const evening = { ...time, hour: 23, minute: 30 };
    const sleep = decideNpcActivity(npc, needs, evening)!;
    const morning = { ...night, day: 2, weekday: 1, hour: 0, minute: 30 };
    expect(decideNpcActivity(npc, needs, morning, sleep)).toBe(sleep);
    expect(decideNpcActivity(npc, { ...needs, health: 10 }, morning, sleep)?.activity).toBe("medical-care");
  });
});
