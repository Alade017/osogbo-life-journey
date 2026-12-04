import { describe, expect, it } from "vitest";
import { populationNpcMotion } from "@/game/npc-population-motion";

describe("population NPC motion", () => {
  it("prioritizes movement over activities", () => {
    expect(populationNpcMotion(true, "working")).toBe("Walk");
    expect(populationNpcMotion(true, "sitting")).toBe("Walk");
  });
  it.each([
    ["working", "Work"],
    ["socializing", "Talk"],
    ["sitting", "Sit"],
    ["cooking", "Cook"],
    ["dancing", "Dance"],
    ["greeting", "Interact"],
    ["walking", "Idle"],
    ["unknown", "Idle"],
  ])("maps %s to %s when stationary", (activity, expected) => {
    expect(populationNpcMotion(false, activity)).toBe(expected);
  });
});
