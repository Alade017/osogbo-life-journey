import { describe, expect, it } from "vitest";
import {
  HOME_EDIT_POLAR_ANGLE,
  HOME_INTERIOR_PITCH_DEGREES,
  HOME_INTERIOR_POLAR_ANGLE,
} from "@/game/camera-presets";

describe("camera presets", () => {
  it("home interiors sit within the spec's 0 to 10 degree pitch", () => {
    expect(HOME_INTERIOR_PITCH_DEGREES).toBeGreaterThanOrEqual(0);
    expect(HOME_INTERIOR_PITCH_DEGREES).toBeLessThanOrEqual(10);
    expect(HOME_INTERIOR_POLAR_ANGLE).toBeCloseTo((Math.PI / 180) * 82, 6);
  });

  it("edit mode keeps a steeper overhead view than the room view", () => {
    expect(HOME_EDIT_POLAR_ANGLE).toBeLessThan(HOME_INTERIOR_POLAR_ANGLE);
  });
});
