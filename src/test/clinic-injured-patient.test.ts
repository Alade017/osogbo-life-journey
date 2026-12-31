import { describe, expect, it } from "vitest";
import {
  INJURED_FALL_SECONDS,
  INJURED_LYING_UNTIL_SECONDS,
  injuredFallProgress,
  injuredPlayerOnRoad,
} from "@/lib/clinic-accident";

describe("injuredPlayerOnRoad", () => {
  it("has the injured player lying on the road from the injury until the ambulance takes them", () => {
    expect(injuredPlayerOnRoad(0)).toBe(true);
    expect(injuredPlayerOnRoad(15)).toBe(true);
    expect(injuredPlayerOnRoad(INJURED_LYING_UNTIL_SECONDS - 0.1)).toBe(true);
  });

  it("takes the player off the road once the ambulance has loaded them", () => {
    expect(injuredPlayerOnRoad(INJURED_LYING_UNTIL_SECONDS)).toBe(false);
    expect(injuredPlayerOnRoad(40)).toBe(false);
  });

  it("never shows the player before the injury", () => {
    expect(injuredPlayerOnRoad(-1)).toBe(false);
  });
});

describe("injuredFallProgress", () => {
  it("starts standing and lands flat within the fall time", () => {
    expect(injuredFallProgress(0)).toBe(0);
    expect(injuredFallProgress(INJURED_FALL_SECONDS)).toBe(1);
    expect(injuredFallProgress(10)).toBe(1);
  });

  it("eases out, so most of the fall happens early", () => {
    const half = injuredFallProgress(INJURED_FALL_SECONDS / 2);
    expect(half).toBeGreaterThan(0.5);
    expect(half).toBeLessThan(1);
  });
});
