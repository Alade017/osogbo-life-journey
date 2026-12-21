// @vitest-environment node
import { describe, expect, it } from "vitest";
import { dressingCollisionSize } from "../components/3d/props/dressing";
import { neighborhoodDressingFootprint } from "../game/neighborhood-geometry";

describe("neighborhood dressing footprints", () => {
  it("uses the umbrella canopy footprint", () => {
    const footprint = neighborhoodDressingFootprint(
      { x: 20, y: 30 },
      0.025,
      dressingCollisionSize("umbrella"),
    );
    expect(footprint).toEqual({ left: -16, top: -6, width: 72, height: 72 });
  });

  it("includes the dye-vat rim in its collision footprint", () => {
    const size = dressingCollisionSize("dye-vat");
    expect(size.width).toBeCloseTo(1.872);
    expect(size.depth).toBeCloseTo(1.872);
  });

  it("keeps jerrycan stacks rectangular and expands their bounds when rotated", () => {
    const size = dressingCollisionSize("jerrycans");
    const footprint = neighborhoodDressingFootprint({ x: 0, y: 0 }, 1, size);
    const rotated = neighborhoodDressingFootprint(
      { x: 0, y: 0, rotation: Math.PI / 2 },
      1,
      size,
    );
    expect(size).toEqual({ width: 0.64, depth: 0.28 });
    expect(footprint?.width).toBeCloseTo(size.width);
    expect(footprint?.height).toBeCloseTo(size.depth);
    expect(rotated?.width).toBeCloseTo(footprint!.height);
    expect(rotated?.height).toBeCloseTo(footprint!.width);
  });

  it("uses the palm trunk rather than its canopy for collision", () => {
    const size = dressingCollisionSize("palm");
    expect(size.width).toBeCloseTo(0.5202);
    expect(size.depth).toBeCloseTo(0.5202);
  });

  it("uses the tank support footprint and rejects invalid scene scales or dimensions", () => {
    expect(dressingCollisionSize("water-tank").width).toBeCloseTo(0.936);
    expect(dressingCollisionSize("water-tank").depth).toBeCloseTo(0.936);
    expect(
      neighborhoodDressingFootprint({ x: 0, y: 0 }, 0, dressingCollisionSize("umbrella")),
    ).toBeNull();
    expect(
      neighborhoodDressingFootprint(
        { x: Number.NaN, y: 0 },
        1,
        dressingCollisionSize("palm"),
      ),
    ).toBeNull();
    expect(
      neighborhoodDressingFootprint({ x: 0, y: 0 }, 1, { width: 0, depth: 1 }),
    ).toBeNull();
    expect(
      neighborhoodDressingFootprint(
        { x: 0, y: 0, rotation: Number.NaN },
        1,
        dressingCollisionSize("jerrycans"),
      ),
    ).toBeNull();
  });
});
