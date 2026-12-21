// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  neighborhoodDressingFootprint,
  NEIGHBORHOOD_DRESSING_METRICS,
} from "../game/neighborhood-geometry";

describe("neighborhood dressing footprints", () => {
  it("uses the umbrella canopy footprint", () => {
    const footprint = neighborhoodDressingFootprint(
      { kind: "umbrella", x: 20, y: 30 },
      0.025,
    );
    expect(footprint).toEqual({ left: 20 - 36, top: 30 - 36, width: 72, height: 72 });
  });

  it("uses the full dye-vat footprint", () => {
    const footprint = neighborhoodDressingFootprint(
      { kind: "dye-vat", x: 10, y: 12 },
      0.5,
    );
    expect(footprint?.width).toBeCloseTo(3.6);
    expect(footprint?.height).toBeCloseTo(3.6);
  });

  it("keeps jerrycan stacks rectangular and expands their bounds when rotated", () => {
    const footprint = neighborhoodDressingFootprint(
      { kind: "jerrycans", x: 0, y: 0 },
      1,
    );
    const rotated = neighborhoodDressingFootprint(
      { kind: "jerrycans", x: 0, y: 0, rotation: Math.PI / 2 },
      1,
    );
    const { columns, rows, canWidth, canDepth, spacing } = NEIGHBORHOOD_DRESSING_METRICS.jerrycans;
    const stackWidth = columns * canWidth + (columns - 1) * spacing;
    const stackDepth = rows * canDepth + (rows - 1) * spacing;
    expect(footprint?.width).toBeCloseTo(stackWidth);
    expect(footprint?.height).toBeCloseTo(stackDepth);
    expect(rotated?.width).toBeCloseTo(footprint!.height);
    expect(rotated?.height).toBeCloseTo(footprint!.width);
  });

  it("uses the palm trunk rather than its canopy for collision", () => {
    const footprint = neighborhoodDressingFootprint(
      { kind: "palm", x: 0, y: 0 },
      1,
    );
    expect(footprint?.width).toBeCloseTo(0.52);
    expect(footprint?.height).toBeCloseTo(0.52);
  });

  it("rejects invalid scene scales and non-finite placements", () => {
    expect(neighborhoodDressingFootprint({ kind: "umbrella", x: 0, y: 0 }, 0)).toBeNull();
    expect(neighborhoodDressingFootprint({ kind: "palm", x: Number.NaN, y: 0 }, 1)).toBeNull();
  });
});
