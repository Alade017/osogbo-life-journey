import { describe, expect, it } from "vitest";
import {
  neighborhoodAssignableCompoundFootprints,
  neighborhoodAssignableCompoundGateApproach,
  NPC_RESIDENTIAL_DOORWAY_WIDTH,
  NPC_RESIDENTIAL_WALL_CLEARANCE,
  NPC_RESIDENTIAL_BOUNDARY_WALL_THICKNESS,
  NPC_RESIDENTIAL_HOUSE_REAR_INSET,
  NPC_RESIDENTIAL_PLOT_DEPTH_ALLOWANCE,
} from "@/game/neighborhood-geometry";
import {
  neighborhoodNpcPathWithFallback,
  NEIGHBORHOOD_NPC_RESIDENTIAL_PATH_GRID,
  NEIGHBORHOOD_NPC_OBSTACLE_CLEARANCE,
} from "@/game/neighborhood-npc-layout";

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
    const footprints = neighborhoodAssignableCompoundFootprints(compound, unit, [5.2, 3.8], true);
    const houseDepth = compound.height - NPC_RESIDENTIAL_PLOT_DEPTH_ALLOWANCE;
    const houseCenterY = -compound.height / 2 + NPC_RESIDENTIAL_BOUNDARY_WALL_THICKNESS + houseDepth / 2 + NPC_RESIDENTIAL_HOUSE_REAR_INSET;
    const doorwayWallY = compound.y + houseCenterY + houseDepth / 2 - NPC_RESIDENTIAL_BOUNDARY_WALL_THICKNESS / 2;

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
    expect(footprints.every((rect) => rect.clearance === NPC_RESIDENTIAL_WALL_CLEARANCE)).toBe(true);
  });

  it("finds a route from the courtyard through the authored house doorway", () => {
    const unit = 0.0375;
    const compound = {
      x: 150,
      y: 150,
      width: 5.6 / unit,
      height: 5.7 / unit,
    };
    const dimensions = [5.2, 3.8] as const;
    const footprints = neighborhoodAssignableCompoundFootprints(compound, unit, dimensions, true);
    const closedFootprints = neighborhoodAssignableCompoundFootprints(compound, unit, dimensions);
    const courtyard = neighborhoodAssignableCompoundGateApproach(compound, unit, dimensions);
    expect(courtyard).not.toBeNull();
    const houseFront = -compound.height / 2 + NPC_RESIDENTIAL_BOUNDARY_WALL_THICKNESS / unit + dimensions[1] / unit + NPC_RESIDENTIAL_HOUSE_REAR_INSET / unit;
    const interiorThreshold = { x: compound.x, y: compound.y + houseFront - 0.6 / unit };
    const route = neighborhoodNpcPathWithFallback(
      courtyard!,
      interiorThreshold,
      footprints,
      { left: 0, top: 0, width: 400, height: 400 },
      [],
      NEIGHBORHOOD_NPC_RESIDENTIAL_PATH_GRID,
      NEIGHBORHOOD_NPC_OBSTACLE_CLEARANCE,
    );
    expect(route).not.toBeNull();
    expect(route?.at(-1)).toEqual(interiorThreshold);
    expect(neighborhoodNpcPathWithFallback(
      courtyard!,
      interiorThreshold,
      closedFootprints,
      { left: 0, top: 0, width: 400, height: 400 },
      [],
      NEIGHBORHOOD_NPC_RESIDENTIAL_PATH_GRID,
      NEIGHBORHOOD_NPC_OBSTACLE_CLEARANCE,
    )).toBeNull();
  });
});
