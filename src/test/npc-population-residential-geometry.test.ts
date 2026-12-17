import { describe, expect, it } from "vitest";
import {
  neighborhoodAssignableCompoundFootprints,
  NPC_RESIDENTIAL_DOORWAY_WIDTH,
} from "@/game/neighborhood-geometry";

const contains = (
  rect: { left: number; top: number; width: number; height: number },
  x: number,
  y: number,
) =>
  x >= rect.left &&
  x <= rect.left + rect.width &&
  y >= rect.top &&
  y <= rect.top + rect.height;

describe("NPC residential compound collision", () => {
  it("keeps the rendered south-facing house doorway open in the collision footprint", () => {
    const compound = { x: 100, y: 100, width: 5.6, height: 5.7 };
    const unit = 1;
    const footprints = neighborhoodAssignableCompoundFootprints(compound, unit);
    const houseDepth = compound.height - 1.9;
    const houseCenterY = -compound.height / 2 + 0.2 + houseDepth / 2 + 0.05;
    const doorwayWallY = compound.y + houseCenterY + houseDepth / 2 - 0.1;

    expect(footprints.length).toBe(10);
    expect(
      footprints.some((rect) => contains(rect, compound.x, doorwayWallY)),
    ).toBe(false);
    expect(
      footprints.some((rect) =>
        contains(rect, compound.x + NPC_RESIDENTIAL_DOORWAY_WIDTH / 2 + 0.1, doorwayWallY),
      ),
    ).toBe(true);
    expect(
      footprints.some((rect) => contains(rect, compound.x, compound.y)),
    ).toBe(false);
  });
});
