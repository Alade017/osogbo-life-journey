import {
  FOUR_ROOM_HOME_TYPES,
  isWallArtKind,
  HOUSE_ROOM_SIZE,
  roomCoordinatesToPercent,
  type GuideZoneBounds,
} from "./house-room-contract";
import { duplexBlueprint } from "./duplex-blueprint";
import { bungalowBlueprint } from "./bungalow-blueprint";
import { boundsContain } from "./house-blueprints";

function blueprintGuideBounds(
  slotType: string,
  artKey: string,
  houseTypeId: "bungalow" | "duplex" = "bungalow",
  floor: 0 | 1 = 0,
): GuideZoneBounds | null {
  const [width, depth] = HOUSE_ROOM_SIZE[houseTypeId]!;
  const plan =
    houseTypeId === "duplex"
      ? duplexBlueprint(width, depth, floor)
      : bungalowBlueprint(width, depth);
  const key = `${artKey} ${slotType}`.toLowerCase();
  const id =
    slotType === "fitness"
      ? "gym"
      : slotType === "bed" || slotType === "storage" || slotType === "light"
        ? "bedroom"
        : slotType === "bathroom"
          ? "bathroom"
          : /dining[- ]?(table|chair)|dining/.test(key)
            ? "dining"
            : slotType === "kitchen"
              ? "kitchen"
              : /computer|desk|office/.test(key)
                ? "study"
                : "sitting";
  const target =
    houseTypeId === "duplex" && (id as string) === "bedroom-2" && floor === 0
      ? "bedroom"
      : houseTypeId === "duplex" && id === "kitchen" && floor === 1
        ? "study"
        : id;
  const room = plan.rooms.find((room) => room.id === target);
  if (!room) return null;
  const [x0, y1] = roomCoordinatesToPercent(room.minX, room.minZ, width, depth);
  const [x1, y0] = roomCoordinatesToPercent(room.maxX, room.maxZ, width, depth);
  return { x0, x1, y0, y1 };
}

/** Zones of the room, in room percent: x runs left to right, y runs front (0) to back (100). */
export const GUIDE_ZONE_BOUNDS = {
  sleep: { x0: 0, x1: 50, y0: 50, y1: 100 },
  living: { x0: 20, x1: 80, y0: 30, y1: 100 },
  kitchen: { x0: 50, x1: 100, y0: 50, y1: 100 },
  wet: { x0: 50, x1: 100, y0: 0, y1: 50 },
} satisfies Record<string, GuideZoneBounds>;

export type GuideZoneName = keyof typeof GUIDE_ZONE_BOUNDS;

type GuideRule = { hint: string; zone: GuideZoneName | null };

/** Recommended places from the room arrangement guide, keyed by item slot type. */
const GUIDE_RULES: Record<string, GuideRule> = {
  bed: {
    hint: "Place in a bedroom with the headboard against a solid wall and access on at least one side.",
    zone: "sleep",
  },
  storage: {
    hint: "Keep wardrobes against a bedroom wall, with enough room to open their doors.",
    zone: "sleep",
  },
  light: {
    hint: "Use as a bedside lamp or floor lamp; keep it clear of the walking route.",
    zone: "sleep",
  },
  seat: {
    hint: "Place seating against a solid living-room wall, facing the television or a window.",
    zone: "living",
  },
  device: {
    hint: "Place the television opposite the main seating, avoiding window glare.",
    zone: "living",
  },
  table: {
    hint: "Coffee and side tables belong beside seating; keep the main walking route open.",
    zone: "living",
  },
  kitchen: {
    hint: "Group cooking and cold-storage appliances along the kitchen worktop wall.",
    zone: "kitchen",
  },
  bathroom: {
    hint: "Keep bathroom fittings inside the wet room and clear of the door swing.",
    zone: "wet",
  },
  plant: {
    hint: "Use a corner with natural light, clear of doors and circulation paths.",
    zone: null,
  },
  decor: {
    hint: "Hang wall art at eye level; keep floor decor out of the walking route.",
    zone: null,
  },
};

export type ArrangementGuide = { hint: string; zoneBounds: GuideZoneBounds | null };

/** The suggestion for an item, or null when the guide has nothing for it. Wall art is handled separately. */
export function guideFor(
  slotType: string,
  artKey: string,
  houseTypeId?: string,
  floor: 0 | 1 = 0,
): ArrangementGuide | null {
  const key = `${artKey} ${slotType}`.toLowerCase();
  if (isWallArtKind(artKey)) {
    return { hint: "On the back wall. Slide it to where you want it.", zoneBounds: null };
  }
  if (/dining[- ]?(table|chair)|dining/.test(key)) {
    if (houseTypeId === "duplex" && floor === 1)
      return { hint: "The dining area is downstairs, beside the kitchen.", zoneBounds: null };
    if (houseTypeId === "bungalow" || houseTypeId === "duplex")
      return {
        hint: "Place the dining table in the dining room, with about 90 cm behind pulled-out chairs.",
        zoneBounds: blueprintGuideBounds("table", "dining-table", houseTypeId, floor),
      };
    if (houseTypeId === "mini-flat")
      return {
        hint: "Use the kitchen/dining area; leave a clear route between the kitchen and living room.",
        zoneBounds: GUIDE_ZONE_BOUNDS.kitchen,
      };
    if (houseTypeId === "studio-flat")
      return {
        hint: "Keep the dining table near the kitchen edge, separate from the bed and bathroom door.",
        zoneBounds: GUIDE_ZONE_BOUNDS.kitchen,
      };
    return {
      hint: "This room shares dining facilities; avoid blocking the sleeping area.",
      zoneBounds: null,
    };
  }
  if (!/bedside/.test(key) && /coffee[- ]?table|side[- ]?table/.test(key))
    return {
      hint: "Keep the coffee table 40–45 cm from the sofa, with a clear route around it.",
      zoneBounds:
        houseTypeId === "bungalow" || houseTypeId === "duplex"
          ? blueprintGuideBounds("seat", "sofa", houseTypeId, floor)
          : GUIDE_ZONE_BOUNDS.living,
    };
  if (/floor[- ]?lamp/.test(key))
    return {
      hint: "Place the floor lamp beside the sofa or in a corner, away from the main walking route.",
      zoneBounds:
        houseTypeId === "bungalow" || houseTypeId === "duplex"
          ? blueprintGuideBounds("seat", "sofa", houseTypeId, floor)
          : GUIDE_ZONE_BOUNDS.living,
    };
  if (
    /fridge|freezer|cooker|stove|microwave|oven/.test(key) &&
    houseTypeId === "duplex" &&
    floor === 1
  )
    return {
      hint: "Place cooking and cold-storage appliances in the downstairs kitchen.",
      zoneBounds: null,
    };
  if (houseTypeId === "duplex" && floor === 1 && slotType === "kitchen")
    return { hint: "Place cooking appliances in the downstairs kitchen.", zoneBounds: null };
  if ((houseTypeId === "bungalow" || houseTypeId === "duplex") && slotType === "fitness")
    return {
      hint:
        houseTypeId === "duplex" && floor === 0
          ? "The gym is upstairs."
          : "In the shared gym, leaving space around equipment and the door.",
      zoneBounds:
        houseTypeId === "duplex" && floor === 0
          ? null
          : blueprintGuideBounds(slotType, artKey, houseTypeId, floor),
    };
  const rule = GUIDE_RULES[slotType];
  if (!rule) return null;
  if (houseTypeId === "bungalow" || houseTypeId === "duplex")
    return {
      hint:
        slotType === "bathroom"
          ? "In the common bathroom or master ensuite, clear of the door."
          : slotType === "bed" || slotType === "storage" || slotType === "light"
            ? "In any bedroom, keeping space beside the bed and door."
            : rule.hint,
      zoneBounds: rule.zone ? blueprintGuideBounds(slotType, artKey, houseTypeId, floor) : null,
    };
  return { hint: rule.hint, zoneBounds: rule.zone ? GUIDE_ZONE_BOUNDS[rule.zone] : null };
}

/** Where the entrance door sits on the back wall, in room percent. */
export function houseDoorPercentX(houseTypeId: string): number {
  return houseTypeId === "studio-flat" ||
    houseTypeId === "bungalow" ||
    FOUR_ROOM_HOME_TYPES.includes(houseTypeId)
    ? 22
    : 74;
}

const SOFT_SLOT_TYPES = new Set(["bed", "seat"]);

/**
 * Notes for a placement that goes against the guide. They inform only: a player can
 * still place the item where they choose.
 */
export function arrangementWarnings(
  slotType: string,
  artKey: string,
  x: number,
  y: number,
  doorX: number,
  houseTypeId?: string,
  floor: 0 | 1 = 0,
): string[] {
  if (isWallArtKind(artKey)) return [];
  let inWet = x > 50 && y < 50;
  let inSleep = x <= 50 && y >= 50;
  if (houseTypeId === "bungalow" || houseTypeId === "duplex") {
    const [width, depth] = HOUSE_ROOM_SIZE[houseTypeId]!;
    const plan =
      houseTypeId === "duplex"
        ? duplexBlueprint(width, depth, floor)
        : bungalowBlueprint(width, depth);
    const px = (x / 100 - 0.5) * (width - 0.8),
      pz = (0.5 - y / 100) * (depth - 0.8);
    inWet = plan.wetAreas.some((area) => boundsContain(area, px, pz));
    inSleep = plan.rooms.some(
      (room) =>
        room.id.startsWith("bedroom") &&
        boundsContain(room, px, pz) &&
        !("exclude" in room && room.exclude && boundsContain(room.exclude, px, pz)),
    );
  }
  const notes: string[] = [];
  const againstWall = x <= 12 || x >= 88 || y >= 88;
  if (slotType === "bed" && !againstWall) {
    notes.push("Beds sit best against a wall, ideally in a corner.");
  }
  if (SOFT_SLOT_TYPES.has(slotType) && inWet) {
    notes.push("Keep soft furniture off the wet tiles.");
  }
  if (slotType === "bathroom" && !inWet) {
    notes.push("Shower, toilet and sink belong on the wet tiles.");
  }
  if (slotType === "kitchen" && inSleep) {
    notes.push("Cooking items sit on the right side, near the sink.");
  }
  if (Math.abs(x - doorX) <= 10 && y >= 50) {
    notes.push("Keep the path from the door clear.");
  }
  return notes;
}
