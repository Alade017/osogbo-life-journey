/** Pure presentation/footprint contract shared by the 3D renderer and movement validation. */
export const NEIGHBORHOOD_TILE_SIZE = 80;
export const NPC_RESIDENTIAL_DOORWAY_WIDTH = 1.12;
export const NEIGHBORHOOD_PROJECTION = { x: 0.45, y: 0.22, originX: 1180, originY: 920 } as const;
export type GroundRect = { left: number; top: number; width: number; height: number; clearance?: number };

export function projectNeighborhood(x: number, y: number) {
  const p = NEIGHBORHOOD_PROJECTION;
  return { x: p.originX + (x - y) * p.x, y: p.originY + (x + y) * p.y };
}

export function unprojectNeighborhood(x: number, y: number) {
  const p = NEIGHBORHOOD_PROJECTION;
  const difference = (x - p.originX) / p.x;
  const sum = (y - p.originY) / p.y;
  return { x: (sum + difference) / 2, y: (sum - difference) / 2 };
}

export function neighborhoodDepth(x: number, y: number, bias = 0) {
  return (x + y) * 0.25 + bias;
}

/** Preserve the existing authoritative building extents and entrance opening. */
export function neighborhoodBuildingFootprint(object: { x: number; y: number }): GroundRect {
  return { left: object.x - 57, top: object.y - 62, width: 114, height: 58 };
}

export function neighborhoodObstacleFootprint(object: {
  x: number;
  y: number;
  width: number;
  height: number;
}): GroundRect {
  return {
    left: object.x - object.width / 2,
    top: object.y - object.height / 2,
    width: object.width,
    height: object.height,
  };
}


/**
 * Collision pieces for a generated NPC residence. The compound perimeter keeps its
 * south-facing gate open, and the house uses wall segments around its real south-facing
 * doorway so movement can pass through the same opening rendered by compoundParts().
 *
 * Dimensions are returned in neighborhood-area coordinates. `unit` is the
 * renderer's metres-per-area-unit scale, matching compoundParts().
 */
export function neighborhoodAssignableCompoundFootprints(
  object: { x: number; y: number; width: number; height: number },
  unit: number,
  houseDimensions?: readonly [number, number],
  doorOpen = false,
): GroundRect[] {
  if (
    ![object.x, object.y, object.width, object.height, unit].every(Number.isFinite) ||
    object.width <= 0 ||
    object.height <= 0 ||
    unit <= 0
  ) return [];

  const wall = 0.2 / unit;
  const gate = Math.min(1.2 / unit, object.width * 0.35);
  const side = (object.width - gate) / 2;
  const houseWidth = Math.max(
    0.1,
    (houseDimensions?.[0] ?? (object.width * unit - 0.4)) / unit,
  );
  const houseDepth = Math.max(
    0.1,
    (houseDimensions?.[1] ?? (object.height * unit - 1.9)) / unit,
  );
  const houseY = -object.height / 2 + wall + houseDepth / 2 + 0.05 / unit;
  const rect = (cx: number, cy: number, width: number, height: number): GroundRect => ({
    left: object.x + cx - width / 2,
    top: object.y + cy - height / 2,
    width,
    height,
    clearance: 4,
  });

  return [
    // Rear and side boundary walls.
    rect(0, -object.height / 2 + wall / 2, object.width, wall),
    rect(-object.width / 2 + wall / 2, 0, wall, object.height),
    rect(object.width / 2 - wall / 2, 0, wall, object.height),
    // Front boundary wall split around the actual rendered gate opening.
    rect(-(object.width + gate) / 4, object.height / 2 - wall / 2, side, wall),
    rect((object.width + gate) / 4, object.height / 2 - wall / 2, side, wall),
    // Match the generic NPC shell. The front wall opens only while an authorized
    // resident is in an active entry/inside/exit transition.
    rect(0, houseY - houseDepth / 2 + wall / 2, houseWidth, wall),
    rect(-houseWidth / 2 + wall / 2, houseY, wall, houseDepth),
    rect(houseWidth / 2 - wall / 2, houseY, wall, houseDepth),
    ...(doorOpen
      ? [
          rect(
            -(NPC_RESIDENTIAL_DOORWAY_WIDTH / 2 + (houseWidth - NPC_RESIDENTIAL_DOORWAY_WIDTH) / 4),
            houseY + houseDepth / 2 - wall / 2,
            (houseWidth - NPC_RESIDENTIAL_DOORWAY_WIDTH) / 2,
            wall,
          ),
          rect(
            NPC_RESIDENTIAL_DOORWAY_WIDTH / 2 + (houseWidth - NPC_RESIDENTIAL_DOORWAY_WIDTH) / 4,
            houseY + houseDepth / 2 - wall / 2,
            (houseWidth - NPC_RESIDENTIAL_DOORWAY_WIDTH) / 2,
            wall,
          ),
        ]
      : [rect(0, houseY + houseDepth / 2 - wall / 2, houseWidth, wall)]),
  ];
}

/** Center of the clear courtyard behind an assignable compound's south-facing gate. */
export function neighborhoodAssignableCompoundGateApproach(
  object: { x: number; y: number; width: number; height: number },
  unit: number,
  houseDimensions?: readonly [number, number],
): { x: number; y: number } | null {
  if (
    ![object.x, object.y, object.width, object.height, unit].every(Number.isFinite) ||
    object.width <= 0 || object.height <= 0 || unit <= 0
  ) return null;

  const wall = 0.2 / unit;
  const houseDepth = Math.max(
    0.1,
    (houseDimensions?.[1] ?? (object.height * unit - 1.9)) / unit,
  );
  const houseFront = -object.height / 2 + wall + houseDepth + 0.05 / unit;
  const courtyardCenter = (houseFront + object.height / 2) / 2;
  return { x: object.x, y: object.y + courtyardCenter };
}
