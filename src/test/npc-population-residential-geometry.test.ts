import { describe, expect, it } from "vitest";
import {
  neighborhoodAssignableCompoundFootprints,
  neighborhoodAssignableCompoundGateApproach,
  NPC_RESIDENTIAL_DOORWAY_WIDTH,
} from "@/game/neighborhood-geometry";
import { neighborhoodNpcPathWithFallback } from "@/game/neighborhood-npc-layout";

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
    expect(footprints.every((rect) => rect.clearance === 4)).toBe(true);
  });

  it("finds a route from the courtyard through the authored house doorway", () => {
    const compound = { x: 100, y: 100, width: 5.6, height: 5.7 };
    const unit = 1;
    const footprints = neighborhoodAssignableCompoundFootprints(compound, unit, [5.2, 3.8]);
    const courtyard = neighborhoodAssignableCompoundGateApproach(compound, unit, [5.2, 3.8]);
    expect(courtyard).not.toBeNull();
    const route = neighborhoodNpcPathWithFallback(
      courtyard!,
      { x: compound.x, y: compound.y + 0.6 },
      footprints,
      { left: 0, top: 0, width: 300, height: 300 },
      [],
      0.25,
      22,
    );
    expect(route).not.toBeNull();
    expect(route?.at(-1)).toEqual({ x: compound.x, y: compound.y + 0.6 });
  });
});
