import type { NeighborhoodDressingKind } from "../../../game/neighborhood-model";
import { WORLD_SCALE } from "../world-theme";
import { NEIGHBORHOOD_DRESSING_METRICS } from "../../../game/neighborhood-geometry";
import {
  dyeVatParts,
  jerrycanStackParts,
  marketUmbrellaParts,
  palmTreeParts,
  waterTankParts,
  type PropPart,
} from "./procedural-props";

const cache = new Map<NeighborhoodDressingKind, PropPart[]>();

/** Built once per kind and shared by every placement of that kind. */
export function dressingPartsFor(kind: NeighborhoodDressingKind): PropPart[] {
  const cached = cache.get(kind);
  if (cached) return cached;
  const parts = buildDressing(kind);
  cache.set(kind, parts);
  return parts;
}

function buildDressing(kind: NeighborhoodDressingKind): PropPart[] {
  switch (kind) {
    case "umbrella":
      return marketUmbrellaParts({ height: 1.9, radius: NEIGHBORHOOD_DRESSING_METRICS.umbrella.radius });
    case "jerrycans":
      return jerrycanStackParts({ columns: 3, rows: 2, layers: 2, can: { width: NEIGHBORHOOD_DRESSING_METRICS.jerrycans.width / 3.2, height: 0.3, depth: (NEIGHBORHOOD_DRESSING_METRICS.jerrycans.depth - 0.02) / 2 } });
    case "water-tank":
      return waterTankParts({ height: 3.2, tankRadius: NEIGHBORHOOD_DRESSING_METRICS["water-tank"].radius });
    case "dye-vat":
      return dyeVatParts({ radius: NEIGHBORHOOD_DRESSING_METRICS["dye-vat"].radius / 1.04, height: 0.7 });
    case "palm":
      return palmTreeParts({
        height: WORLD_SCALE.character * 3.4,
        frondLength: WORLD_SCALE.character * 1.5,
      });
  }
}
