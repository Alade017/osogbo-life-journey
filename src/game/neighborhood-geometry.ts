/** Pure presentation/footprint contract shared by the 3D renderer and movement validation. */
export const NEIGHBORHOOD_TILE_SIZE = 80;
export const NEIGHBORHOOD_PROJECTION = { x: 0.45, y: 0.22, originX: 1180, originY: 920 } as const;
export type GroundRect = { left: number; top: number; width: number; height: number };

export type NeighborhoodDressingFootprintInput = Readonly<{
  x: number;
  y: number;
  rotation?: number;
}>;

/**
 * Converts a procedural prop's metre dimensions into an area-coordinate AABB.
 * Rotation is applied before conversion so pathfinding receives the full ground footprint.
 */
export function neighborhoodDressingFootprint(
  item: NeighborhoodDressingFootprintInput,
  sceneUnit: number,
  size: Readonly<{ width: number; depth: number }>,
): GroundRect | null {
  if (
    ![item.x, item.y, sceneUnit, size.width, size.depth, item.rotation ?? 0].every(Number.isFinite) ||
    sceneUnit <= 0 ||
    size.width <= 0 ||
    size.depth <= 0
  ) {
    return null;
  }

  const cosine = Math.abs(Math.cos(item.rotation ?? 0));
  const sine = Math.abs(Math.sin(item.rotation ?? 0));
  const width = (size.width * cosine + size.depth * sine) / sceneUnit;
  const depth = (size.width * sine + size.depth * cosine) / sceneUnit;
  return {
    left: item.x - width / 2,
    top: item.y - depth / 2,
    width,
    height: depth,
  };
}

/**
 * WorldHouse roof/eave geometry extends beyond its body. For Olaiya shop obstacles,
 * reduce the body dimensions so those visible overhangs remain inside the authored
 * obstacle footprint used by movement collision.
 */
export function neighborhoodWorldHouseFootprintSize(
  width: number,
  depth: number,
  variant: string,
): Readonly<{ width: number; depth: number }> | null {
  if (![width, depth].every(Number.isFinite) || width <= 0 || depth <= 0) return null;
  const widthOverhang = 0.16;
  const depthOverhang = variant === "market" || variant === "food" ? 0.205 : 0.16;
  const fittedWidth = width - widthOverhang * 2;
  const fittedDepth = depth - depthOverhang * 2;
  return fittedWidth > 0 && fittedDepth > 0
    ? { width: fittedWidth, depth: fittedDepth }
    : null;
}

/** Front-to-back centre offset for the vulcanizer's stacked tyre props. */
export function olaiyaVulcanizerTireCenterOffset(depth: number): number | null {
  return Number.isFinite(depth) && depth > 0 ? depth * 0.32 : null;
}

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


export const RESIDENTIAL_COMPOUND_HOUSE_WIDTH_RATIO = 0.72;
export const RESIDENTIAL_NPC_DOOR_CENTER_RATIO = 0.335;

export type ResidentialCompoundDoor = Readonly<{
  kind: "player" | "npc";
  center: number;
  width: number;
}>;

export function residentialCompoundDoorLayout(
  houseWidth: number,
): readonly [ResidentialCompoundDoor, ResidentialCompoundDoor] {
  const width = Number.isFinite(houseWidth) && houseWidth > 0 ? houseWidth : 0;
  return [
    { kind: "player", center: 0, width: Math.min(0.42, width * 0.22) },
    {
      kind: "npc",
      center: width * RESIDENTIAL_NPC_DOOR_CENTER_RATIO,
      width: Math.min(0.63, width * 0.324),
    },
  ];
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
      width <= 0 || depth <= 0 || sceneUnit <= 0 ||
      (frontageSide !== 1 && frontageSide !== -1)) return [];

  const wallT = 0.2;
  const gate = Math.min(1.2, width * 0.35);
  const houseW = width * RESIDENTIAL_COMPOUND_HOUSE_WIDTH_RATIO;
  const houseD = depth * 0.5;
  const houseZ = -depth / 2 + wallT + houseD / 2 + 0.05;
  const doorOpenings = residentialCompoundDoorLayout(houseW);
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
  const npcDoor = doorOpenings.find((door) => door.kind === "npc");
  if (npcDoor) {
    rectangles.push({
      cx: npcDoor.center - npcDoor.width / 2 + 0.025,
      cz: houseZ + houseD / 2 + 0.01 - npcDoor.width / 2,
      width: 0.05,
      depth: npcDoor.width,
    });
  }

  // Split the house's front wall around both the private player door and the NPC door.
  const doorCenters = doorOpenings
    .map((door) => ({ start: door.center - door.width / 2, end: door.center + door.width / 2 }))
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

