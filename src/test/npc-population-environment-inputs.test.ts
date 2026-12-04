import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { weatherForDay } from "@/lib/world-simulation";
import { populationEnvironmentFromSnapshots } from "@/game/npc-population-environment-inputs";
const inputs = { closedLocationSlugs: new Set(["market"]), unsafeDistrictIds: new Set<string>() };
describe("population environment inputs", () => {
  it("uses shared simulated weather when no snapshot is supplied", () => {
    expect(populationEnvironmentFromSnapshots(INITIAL_GAME_TIME, inputs).weather).toBe(
      weatherForDay(INITIAL_GAME_TIME.day),
    );
  });
  it("honors supplied weather and closure data without fetching", () => {
    const result = populationEnvironmentFromSnapshots(INITIAL_GAME_TIME, {
      ...inputs,
      weather: "heavy-rain",
    });
    expect(result.weather).toBe("heavy-rain");
    expect(result.closedLocationSlugs).toBe(inputs.closedLocationSlugs);
    expect(result.events).toEqual([]);
  });
});
