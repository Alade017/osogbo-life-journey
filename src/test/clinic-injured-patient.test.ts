import { describe, expect, it } from "vitest";
import { injuredPlayerOnRoad, INJURED_LYING_UNTIL_SECONDS } from "@/lib/clinic-accident";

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
