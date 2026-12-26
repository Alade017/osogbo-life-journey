import { describe, expect, it } from "vitest";
import { populationNpcMotion } from "@/game/npc-population-motion";

describe("population NPC motion", () => {
  it("prioritizes movement over activities", () => {
    expect(populationNpcMotion(true, "working")).toBe("Walk");
    expect(populationNpcMotion(true, "sitting")).toBe("Walk");
    expect(populationNpcMotion(true, "sleep")).toBe("Walk");
    expect(populationNpcMotion(true, "rest")).toBe("Walk");
    expect(populationNpcMotion(true, "eating")).toBe("Walk");
    expect(populationNpcMotion(true, "drinking")).toBe("Walk");
  });
  it.each([
    ["working", "Work"],
    ["socializing", "Talk"],
    ["sitting", "Sit"],
    ["cooking", "Cook"],
    ["sleep", "Sleep"],
    ["sleeping", "Sleep"],
    ["rest", "Rest"],
    ["resting", "Rest"],
    ["lie_down", "LieDown"],
    ["wake", "Wake"],
    ["eat", "Eat"],
    ["eating", "Eat"],
    ["drink", "Drink"],
    ["drinking", "Drink"],
    ["dancing", "Dance"],
    ["greeting", "Interact"],
    ["walking", "Idle"],
    ["unknown", "Idle"],
  ])("maps %s to %s when stationary", (activity, expected) => {
    expect(populationNpcMotion(false, activity)).toBe(expected);
  });
});
