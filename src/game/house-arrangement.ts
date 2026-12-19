import type { HousePlacement, HouseSlot } from "@/components/game/housing/HouseRoomScene";
import {
  HOUSE_ROOM_SIZE,
  HOUSE_GRID_SIZE,
  houseGridCellCenter,
  isWallArtKind,
  houseDoorThreshold,
  houseRoomViews,
  houseStairs,
  roomViewContains,
  type HouseRoomView,
} from "@/components/game/housing/house-room-contract";
import { houseDoorClearanceObstacles } from "@/game/house-navigation";
import {
  findRoomPath,
  furnitureObstacle,
  furnitureOperatingObstacle,
  furnitureBlocksWindow,
  houseWindowClearanceObstacles,
  placementPoint,
  roomObstacles,
  type RoomPoint,
  type RoomObstacle,
} from "./house-navigation";

export type ArrangementMove = {
  id: string;
  x: number;
  y: number;
  floor: 0 | 1;
  rotation_deg: number;
};
const overlaps = (a: RoomObstacle, b: RoomObstacle, gap = 0) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + gap;
type FurnitureRoomRole =
  "bedroom" | "bathroom" | "gym" | "kitchen" | "dining" | "study" | "living" | "general";

function furnitureRoomRole(item: HousePlacement): FurnitureRoomRole {
  const key = `${item.item_id} ${item.art_key} ${item.slot_type}`.toLowerCase();
  if (/dining[- ]?(table|chair)|dining/.test(key)) return "dining";
  if (/shower|toilet|bath|washbasin|bathroom/.test(key) || item.slot_type === "bathroom")
    return "bathroom";
  if (
    /treadmill|dumbbell|weights|yoga|exercise|fitness|gym/.test(key) ||
    item.slot_type === "fitness"
  )
    return "gym";
  if (
    /fridge|freezer|cooker|stove|microwave|oven|kitchen|cabinet/.test(key) ||
    item.slot_type === "kitchen"
  )
    return "kitchen";
  if (/computer|desk|office/.test(key)) return "study";
  if (/floor[- ]?lamp/.test(key)) return "living";
  if (/bed|wardrobe|dresser|bedside/.test(key) || item.slot_type === "bed") return "bedroom";
  if (/coffee[- ]?table|side[- ]?table|sofa|couch|armchair|television|(^|\W)tv(\W|$)|rug/.test(key))
    return "living";
  if (item.slot_type === "seat" || item.slot_type === "device") return "living";
  if (item.slot_type === "storage" || item.slot_type === "light") return "bedroom";
  return "general";
}

/**
 * FurnitureFallback models use local -Z as the back edge for these pieces.
 * Their backs should sit against a solid room boundary, leaving the usable
 * front facing into the room. Rotation is applied as -rotation_deg in the scene.
 */
function furnitureBackWallDistance(
  item: HousePlacement,
  room: HouseRoomView,
  x: number,
  z: number,
  obstacle: RoomObstacle,
): number {
  const key = `${item.art_key} ${item.item_id}`.toLowerCase().replace(/^starter-/, "");
  if (!/(^|[- ])(?:bed|sofa|seat|wardrobe|fridge|stove|microwave|drawer|television)(?:[- ]|$)/.test(key))
    return 0;

  const rotation = ((item.rotation_deg ?? 0) % 360 + 360) % 360;
  const direction: readonly [number, number] =
    rotation === 90 ? [1, 0] :
    rotation === 180 ? [0, 1] :
    rotation === 270 ? [-1, 0] :
    [0, -1];
  const [dx, dz] = direction;
  // At quarter turns the world AABB swaps axes; recover the local depth.
  const localDepth = rotation % 180 === 0 ? obstacle.d : obstacle.w;
  const backX = x + dx * localDepth / 2;
  const backZ = z + dz * localDepth / 2;
  if (dx > 0) return Math.max(0, room.maxX - backX);
  if (dx < 0) return Math.max(0, backX - room.minX);
  if (dz > 0) return Math.max(0, room.maxZ - backZ);
  return Math.max(0, backZ - room.minZ);
}


/**
 * Prefer functional furniture groupings once their anchor piece has been placed.
 * Distances are measured in metres from rendered footprints; this remains a
 * preference rather than a hard constraint so compact rooms can adapt.
 */
function furnitureRelationshipPenalty(
  item: HousePlacement,
  candidate: HousePlacement,
  placed: HousePlacement[],
  room: HouseRoomView,
  slots: HouseSlot[],
  width: number,
  depth: number,
): number {
  const key = `${item.art_key} ${item.item_id}`.toLowerCase().replace(/^starter-/, "");
  const point = placementPoint(candidate, slots, width, depth);
  const angle = ((candidate.rotation_deg ?? 0) * Math.PI) / 180;
  const forward: readonly [number, number] = [-Math.sin(angle), Math.cos(angle)];
  const sameFloor = placed.filter((anchor) => {
    if ((anchor.floor ?? 0) !== (candidate.floor ?? 0)) return false;
    const anchorPoint = placementPoint(anchor, slots, width, depth);
    return roomViewContains(room, anchorPoint[0], anchorPoint[2]);
  });
  const penalties: number[] = [];

  const addAgainst = (
    anchor: HousePlacement,
    measure: (anchorPoint: RoomPoint, anchorObstacle: RoomObstacle) => number,
  ) => penalties.push(measure(
    placementPoint(anchor, slots, width, depth),
    furnitureObstacle(anchor, slots, width, depth),
  ));

  if (/bedside[- ]?table/.test(key)) {
    for (const bed of sameFloor.filter((p) => p.slot_type === "bed" || /(^|[- ])bed([- ]|$)/i.test(`${p.item_id} ${p.art_key}`))) {
      addAgainst(bed, (anchorPoint) => {
        const a = ((bed.rotation_deg ?? 0) * Math.PI) / 180;
        const bedSideX = Math.cos(a), bedSideZ = Math.sin(a);
        const bedForwardX = -Math.sin(a), bedForwardZ = Math.cos(a);
        const dx = point[0] - anchorPoint[0], dz = point[2] - anchorPoint[2];
        const lateral = Math.abs(dx * bedSideX + dz * bedSideZ);
        const longitudinal = Math.abs(dx * bedForwardX + dz * bedForwardZ);
        return Math.abs(lateral - 0.95) * 3 + longitudinal * 3.5;
      });
    }
  }

  if (/coffee[- ]?table|side[- ]?table/.test(key)) {
    for (const sofa of sameFloor.filter((p) => /sofa|couch/.test(`${p.item_id} ${p.art_key}`.toLowerCase()))) {
      addAgainst(sofa, (anchorPoint, anchorObstacle) => {
        const a = ((sofa.rotation_deg ?? 0) * Math.PI) / 180;
        const fx = -Math.sin(a), fz = Math.cos(a);
        const dx = point[0] - anchorPoint[0], dz = point[2] - anchorPoint[2];
        const front = dx * fx + dz * fz;
        const lateral = Math.abs(dx * fz - dz * fx);
        const sofaDepth = (sofa.rotation_deg ?? 0) % 180 === 0 ? anchorObstacle.d : anchorObstacle.w;
        const target = sofaDepth / 2 + 0.325 + 0.35;
        return Math.abs(front - target) * 3.5 + lateral * 4 + (front < 0 ? 4 : 0);
      });
    }
  }

  if (/(^|[- ])(?:television|tv|tv-stand)(?:[- ]|$)/.test(key)) {
    for (const sofa of sameFloor.filter((p) => /sofa|couch/.test(`${p.item_id} ${p.art_key}`.toLowerCase()))) {
      addAgainst(sofa, (anchorPoint) => {
        const a = ((sofa.rotation_deg ?? 0) * Math.PI) / 180;
        const fx = -Math.sin(a), fz = Math.cos(a);
        const dx = point[0] - anchorPoint[0], dz = point[2] - anchorPoint[2];
        const front = dx * fx + dz * fz;
        const lateral = Math.abs(dx * fz - dz * fx);
        const tvFacesSofa = forward[0] * -fx + forward[1] * -fz;
        return Math.abs(front - 2.0) * 1.8 + lateral * 3.5 + (1 - tvFacesSofa) * 1.25;
      });
    }
  }

  if (/dining[- ]?chair/.test(key)) {
    for (const table of sameFloor.filter((p) => /dining[- ]?table/.test(`${p.item_id} ${p.art_key}`.toLowerCase()))) {
      addAgainst(table, (anchorPoint, anchorObstacle) => {
        const dx = anchorPoint[0] - point[0], dz = anchorPoint[2] - point[2];
        const distance = Math.hypot(dx, dz);
        if (distance < 0.001) return 100;
        const facingDot = (dx * forward[0] + dz * forward[1]) / distance;
        const tableRadius = Math.max(anchorObstacle.w, anchorObstacle.d) / 2;
        const targetDistance = tableRadius + 0.21 + 0.12;
        return Math.abs(distance - targetDistance) * 2.5 + (1 - facingDot) * 2.5;
      });
    }
  }

  return penalties.length ? Math.min(...penalties) : 0;
}

function roomRoleIsDedicated(role: FurnitureRoomRole, room: HouseRoomView): boolean {
  switch (role) {
    case "bedroom":
      return ["bedroom", "bedroom-2", "bedroom-3"].includes(room.id);
    case "bathroom":
      return room.id === "bathroom" || room.id === "ensuite";
    case "gym":
      return room.id === "gym";
    case "kitchen":
      return room.id === "kitchen";
    case "dining":
      return room.id === "dining";
    case "study":
      return room.id === "study";
    default:
      return false;
  }
}

function roomRolePriority(
  role: FurnitureRoomRole,
  room: HouseRoomView,
  type: string,
  floor: 0 | 1,
): number {
  const id = room.id;
  switch (role) {
    case "bedroom":
      if (id === "bedroom") return type === "duplex" && floor === 0 ? 2 : 0;
      if (id === "bedroom-2") return 1;
      if (id === "bedroom-3") return 2;
      return id === "room" ? 1 : 3;
    case "bathroom":
      return id === "bathroom" || id === "ensuite" ? 0 : 3;
    case "gym":
      return id === "gym" ? 0 : 3;
    case "kitchen":
      return id === "kitchen" ? 0 : id === "room" ? 1 : 3;
    case "dining":
      return id === "dining" ? 0 : id === "kitchen" ? 1 : id === "room" ? 2 : 3;
    case "study":
      return id === "study" ? 0 : id === "bedroom" ? 1 : id === "sitting" || id === "room" ? 2 : 3;
    case "living":
      return id === "sitting" || id === "family" ? 0 : id === "room" ? 1 : 3;
    case "general":
      return id === "sitting" || id === "room" ? 0 : 1;
  }
}

function preferred(
  item: HousePlacement,
  room: HouseRoomView,
  type: string,
  floor: 0 | 1,
  placed: HousePlacement[],
  slots: HouseSlot[],
  width: number,
  depth: number,
) {
  const role = furnitureRoomRole(item);
  let score = roomRolePriority(role, room, type, floor);
  if (role !== "bedroom" || score >= 3) return score;
  const itemsInRoom = placed.filter((placedItem) => {
    if ((placedItem.floor ?? 0) !== floor) return false;
    const point = placementPoint(placedItem, slots, width, depth);
    return roomViewContains(room, point[0], point[2]);
  });
  const hasBed = itemsInRoom.some(
    (p) => p.slot_type === "bed" || /(^|[- ])bed([- ]|$)/i.test(`${p.item_id} ${p.art_key}`),
  );
  const isBed =
    item.slot_type === "bed" || /(^|[- ])bed([- ]|$)/i.test(`${item.item_id} ${item.art_key}`);
  if (isBed) {
    score +=
      itemsInRoom.filter(
        (p) => p.slot_type === "bed" || /(^|[- ])bed([- ]|$)/i.test(`${p.item_id} ${p.art_key}`),
      ).length * 35;
  } else {
    score += hasBed ? -12 : 8;
    score += itemsInRoom.filter((p) => furnitureRoomRole(p) === "bedroom").length * 5;
  }
  return score;
}
/** Plan all moves before writing anything. Every doorway, room and item stays reachable.
 * Only existing placements are moved; inventory quantities and item identities never change. */
export function planHouseArrangement(
  type: string,
  placements: HousePlacement[],
  slots: HouseSlot[],
): ArrangementMove[] | null {
  const dimensions = HOUSE_ROOM_SIZE[type];
  if (!dimensions || placements.length > 128) return null;
  const [width, depth] = dimensions;
  const floors: Array<0 | 1> = type === "duplex" ? [0, 1] : [0];
  const stairs = houseStairs(type, width, depth);
  const entry = (floor: 0 | 1): RoomPoint =>
    floor === 1 && stairs
      ? [stairs.top[0], 0.06, stairs.top[1]]
      : houseDoorThreshold(type, width, depth);
  const walls = floors.map((floor) => roomObstacles(type, width, depth, [], slots, floor));
  const doorClearances = floors.map((floor) =>
    houseDoorClearanceObstacles(type, width, depth, floor),
  );
  const windowClearances = floors.map((floor) =>
    houseWindowClearanceObstacles(type, width, depth, floor),
  );
  const rooms = floors.map((floor) => houseRoomViews(type, width, depth, floor));
  // Use reachable empty-room anchors, rather than a bedroom centre that may be furnished later.
  const anchors = floors.map((floor) =>
    rooms[floor]!.flatMap((room) => {
      const centre: RoomPoint = [(room.minX + room.maxX) / 2, 0.06, (room.minZ + room.maxZ) / 2];
      const path = findRoomPath(entry(floor), centre, width, depth, walls[floor]!);
      return path?.length ? [path[path.length - 1]!] : [];
    }),
  );
  const sorted = [...placements].sort((a, b) => {
    const area = (p: HousePlacement) => {
      const o = furnitureObstacle(p, slots, width, depth);
      return o.w * o.d;
    };
    return area(b) - area(a) || a.id.localeCompare(b.id);
  });
  const placed: HousePlacement[] = [];
  for (const item of sorted) {
    const role = furnitureRoomRole(item);
    const needsDedicatedRoom =
      ["bedroom", "bathroom", "gym", "kitchen", "dining", "study"].includes(role) &&
      rooms.flat().some((room) => roomRoleIsDedicated(role, room));
    const candidates: Array<{ item: HousePlacement; score: number }> = [];
    for (const floor of floors)
      for (let ix = 0; ix < HOUSE_GRID_SIZE; ix++)
        for (let iy = 0; iy < HOUSE_GRID_SIZE; iy++) {
          for (const rotation of [0, 90, 180, 270]) {
            if (isWallArtKind(item.art_key) && (iy !== HOUSE_GRID_SIZE - 1 || rotation !== 0))
              continue;
            const [xPercent, yPercent] = houseGridCellCenter(ix, iy);
            const candidate = {
              ...item,
              x: xPercent,
              y: yPercent,
              floor,
              rotation_deg: rotation,
            };
            const [x, , z] = placementPoint(candidate, slots, width, depth);
            const room = rooms[floor]!.find((r) => roomViewContains(r, x, z));
            if (!room || ["hallway", "landing", "balcony"].includes(room.id)) continue;
            if (needsDedicatedRoom && !roomRoleIsDedicated(role, room)) continue;
            const o = furnitureObstacle(candidate, slots, width, depth);
            if (
              Math.abs(x) + o.w / 2 > width / 2 - 0.12 ||
              Math.abs(z) + o.d / 2 > depth / 2 - 0.12
            )
              continue;
            if (walls[floor]!.some((w) => overlaps(o, w, 0.08))) continue;
            // Keep door leaves and the usable approach on both sides unobstructed.
            if (doorClearances[floor]!.some((door: RoomObstacle) => overlaps(o, door, 0.02)))
              continue;
            // Low furniture may remain beneath a sill; tall items must not cover glazing.
            if (
              furnitureBlocksWindow(candidate) &&
              windowClearances[floor]!.some((window) => overlaps(o, window, 0.02))
            )
              continue;
            const operating = furnitureOperatingObstacle(candidate, slots, width, depth);
            // Appliance doors, drawers and other service zones must not consume
            // the narrow approach strip directly in front of a window either.
            if (
              operating &&
              windowClearances[floor]!.some((window) => overlaps(operating, window, 0.02))
            )
              continue;
            if (
              operating &&
              (walls[floor]!.some((wall) => overlaps(operating, wall, 0.04)) ||
                placed.some(
                  (previous) =>
                    (previous.floor ?? 0) === floor &&
                    overlaps(operating, furnitureObstacle(previous, slots, width, depth), 0.04),
                ))
            )
              continue;
            if (
              placed.some((previous) => {
                if ((previous.floor ?? 0) !== floor) return false;
                const previousOperating = furnitureOperatingObstacle(previous, slots, width, depth);
                return !!previousOperating && overlaps(previousOperating, o, 0.04);
              })
            )
              continue;
            if (
              placed.some(
                (p) =>
                  (p.floor ?? 0) === floor &&
                  overlaps(o, furnitureObstacle(p, slots, width, depth), 0.12),
              )
            )
              continue;
            const nearWall = Math.min(
              x - room.minX - o.w / 2,
              room.maxX - x - o.w / 2,
              z - room.minZ - o.d / 2,
              room.maxZ - z - o.d / 2,
            );
            const backWallDistance = furnitureBackWallDistance(candidate, room, x, z, o);
            candidates.push({
              item: candidate,
              score:
                preferred(item, room, type, floor, placed, slots, width, depth) * 100 +
                // Backed furniture should meet a wall at its rear, not merely
                // be close to any wall with its usable face pointing into it.
                backWallDistance * 2 +
                furnitureRelationshipPenalty(item, candidate, placed, room, slots, width, depth) +
                nearWall +
                rotation / 10000 +
                floor / 1000,
            });
          }
        }
    candidates.sort((a, b) => a.score - b.score);
    const chosen = candidates.find(({ item: candidate }) => {
      const floor = candidate.floor as 0 | 1;
      const next = [...placed.filter((p) => (p.floor ?? 0) === floor), candidate];
      const obstacles = roomObstacles(type, width, depth, next, slots, floor);
      const start = entry(floor);
      // The rendered entrance is 1.12 m wide. Preserve a 0.9 m-deep entry
      // landing and a small buffer so large furniture cannot pinch the doorway.
      const startBox = { x: start[0], z: start[2], w: 1.12, d: 0.9 };
      if (overlaps(furnitureObstacle(candidate, slots, width, depth), startBox, 0.08)) return false;
      if (stairs) {
        const landing = floor ? stairs.top : stairs.bottom;
        if (
          overlaps(
            furnitureObstacle(candidate, slots, width, depth),
            { x: landing[0], z: landing[1], w: 0.6, d: 0.6 },
            0.2,
          )
        )
          return false;
      }
      // Room anchors may be occupied, but must remain accessible from the same doorway.
      return (
        anchors[floor]!.every(
          (point) => !!findRoomPath(start, point, width, depth, obstacles, true),
        ) &&
        next.every(
          (p) =>
            !!findRoomPath(
              start,
              placementPoint(p, slots, width, depth),
              width,
              depth,
              obstacles,
              true,
            ),
        )
      );
    });
    if (!chosen) return null;
    placed.push(chosen.item);
  }
  return placed.map((p) => ({
    id: p.id,
    x: p.x!,
    y: p.y!,
    floor: p.floor as 0 | 1,
    rotation_deg: p.rotation_deg!,
  }));
}
