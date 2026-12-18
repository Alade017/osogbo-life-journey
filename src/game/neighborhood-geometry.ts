/** Pure presentation/footprint contract shared by the 3D renderer and movement validation. */
export const NEIGHBORHOOD_TILE_SIZE = 80;
export const NEIGHBORHOOD_PROJECTION = { x: 0.45, y: 0.22, originX: 1180, originY: 920 } as const;
export type GroundRect = { left: number; top: number; width: number; height: number };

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
 * Collision rectangles for a residential compound with an authored south-facing gate.
 * Coordinates are returned in neighbourhood units; sceneUnit converts the model's
 * metre dimensions back to the area's coordinate space. Both the player and NPC
 * doorways remain open, while the perimeter and house shell stay collidable.
 */
export function residentialCompoundCollisionFootprints({
  x,
  y,
  width,
  depth,
  sceneUnit,
  frontageSide,
}: {
  x: number;
  y: number;
  width: number;
  depth: number;
  sceneUnit: number;
  frontageSide: -1 | 1;
}): GroundRect[] {
  if (![x, y, width, depth, sceneUnit].every(Number.isFinite) ||
      width <= 0 || depth <= 0 || sceneUnit <= 0) return [];

  const wallT = 0.2;
  const gate = Math.min(1.2, width * 0.35);
  const houseW = width * 0.72;
  const houseD = depth * 0.5;
  const houseZ = -depth / 2 + wallT + houseD / 2 + 0.05;
  const doorWidth = Math.min(0.42, houseW * 0.22);
  const rectangles: Array<{ cx: number; cz: number; width: number; depth: number }> = [
    { cx: 0, cz: -depth / 2 + wallT / 2, width, depth: wallT },
    { cx: -width / 2 + wallT / 2, cz: 0, width: wallT, depth },
    { cx: width / 2 - wallT / 2, cz: 0, width: wallT, depth },
    { cx: -(width + gate) / 4, cz: depth / 2 - wallT / 2, width: (width - gate) / 2, depth: wallT },
    { cx: (width + gate) / 4, cz: depth / 2 - wallT / 2, width: (width - gate) / 2, depth: wallT },
    { cx: -gate / 2, cz: depth / 2 - wallT / 2, width: wallT, depth: wallT },
    { cx: gate / 2, cz: depth / 2 - wallT / 2, width: wallT, depth: wallT },
    { cx: 0, cz: houseZ - houseD / 2 + wallT / 2, width: houseW, depth: wallT },
    { cx: -houseW / 2 + wallT / 2, cz: houseZ, width: wallT, depth: houseD },
    { cx: houseW / 2 - wallT / 2, cz: houseZ, width: wallT, depth: houseD },
  ];

  // Split the house's front wall around both the private player door and the NPC door.
  const doorCenters = [0, houseW * 0.25]
    .map((center) => ({ start: center - doorWidth / 2, end: center + doorWidth / 2 }))
    .sort((a, b) => a.start - b.start);
  const facadeStart = -houseW / 2;
  const facadeEnd = houseW / 2;
  let cursor = facadeStart;
  for (const opening of doorCenters) {
    const start = Math.max(facadeStart, opening.start);
    const end = Math.min(facadeEnd, opening.end);
    if (start > cursor) {
      rectangles.push({
        cx: (cursor + start) / 2,
        cz: houseZ + houseD / 2 - wallT / 2,
        width: start - cursor,
        depth: wallT,
      });
    }
    cursor = Math.max(cursor, end);
  }
  if (cursor < facadeEnd) {
    rectangles.push({
      cx: (cursor + facadeEnd) / 2,
      cz: houseZ + houseD / 2 - wallT / 2,
      width: facadeEnd - cursor,
      depth: wallT,
    });
  }

  return rectangles
    .filter((rect) => rect.width > 0 && rect.depth > 0)
    .map((rect) => {
      const centerX = x + (rect.cx * frontageSide) / sceneUnit;
      const centerY = y + (rect.cz * frontageSide) / sceneUnit;
      return {
        left: centerX - rect.width / sceneUnit / 2,
        top: centerY - rect.depth / sceneUnit / 2,
        width: rect.width / sceneUnit,
        height: rect.depth / sceneUnit,
      };
    });
}
