import type { NeighborhoodDressingKind } from "../../../game/neighborhood-model";
import { WORLD_SCALE } from "../world-theme";
import {
  dyeVatParts,
  jerrycanStackParts,
  marketUmbrellaParts,
  palmTreeParts,
  PROCEDURAL_PROP_FOOTPRINT_RATIOS,
  waterTankParts,
  type PropPart,
} from "./procedural-props";

const DRESSING_DIMENSIONS = {
  umbrella: { height: 1.9, radius: 0.9 },
  jerrycans: {
    columns: 3,
    rows: 2,
    layers: 2,
    spacing: 0.02,
    can: { width: 0.2, height: 0.3, depth: 0.13 },
  },
  "water-tank": { height: 3.2, tankRadius: 0.6 },
  "dye-vat": { radius: 0.9, height: 0.7 },
  palm: {
    height: WORLD_SCALE.character * 3.4,
    frondLength: WORLD_SCALE.character * 1.5,
  },
} as const;

const cache = new Map<NeighborhoodDressingKind, PropPart[]>();

/** Built once per kind and shared by every placement of that kind. */
export function dressingPartsFor(kind: NeighborhoodDressingKind): PropPart[] {
  const cached = cache.get(kind);
  if (cached) return cached;
  const parts = buildDressing(kind);
  cache.set(kind, parts);
  return parts;
}

/** Exact conservative ground footprint in metres for the rendered prop. */
export function dressingCollisionSize(
  kind: NeighborhoodDressingKind,
): Readonly<{ width: number; depth: number }> {
  switch (kind) {
    case "umbrella": {
      const diameter = DRESSING_DIMENSIONS.umbrella.radius * 2;
      return { width: diameter, depth: diameter };
    }
    case "jerrycans": {
      const { columns, rows, spacing, can } = DRESSING_DIMENSIONS.jerrycans;
      return {
        width: columns * can.width + (columns - 1) * spacing,
        depth: rows * can.depth + (rows - 1) * spacing,
      };
    }
    case "water-tank": {
      const { tankRadius } = DRESSING_DIMENSIONS["water-tank"];
      const supportRadius =
        tankRadius *
        (PROCEDURAL_PROP_FOOTPRINT_RATIOS.waterTankSupportOffset +
          PROCEDURAL_PROP_FOOTPRINT_RATIOS.waterTankSupportRadius);
      const diameter = supportRadius * 2;
      return { width: diameter, depth: diameter };
    }
    case "dye-vat": {
      const diameter =
        DRESSING_DIMENSIONS["dye-vat"].radius *
        PROCEDURAL_PROP_FOOTPRINT_RATIOS.dyeVatRimRadius *
        2;
      return { width: diameter, depth: diameter };
    }
    case "palm": {
      const diameter =
        DRESSING_DIMENSIONS.palm.height *
        PROCEDURAL_PROP_FOOTPRINT_RATIOS.palmTrunkBaseRadius *
        2;
      return { width: diameter, depth: diameter };
    }
  }
}

function buildDressing(kind: NeighborhoodDressingKind): PropPart[] {
  switch (kind) {
    case "umbrella":
      return marketUmbrellaParts(DRESSING_DIMENSIONS.umbrella);
    case "jerrycans":
      return jerrycanStackParts(DRESSING_DIMENSIONS.jerrycans);
    case "water-tank":
      return waterTankParts(DRESSING_DIMENSIONS["water-tank"]);
    case "dye-vat":
      return dyeVatParts(DRESSING_DIMENSIONS["dye-vat"]);
    case "palm":
      return palmTreeParts(DRESSING_DIMENSIONS.palm);
  }
}
