import { describe, expect, it } from "vitest";
import { planHouseArrangement } from "@/game/house-arrangement";
import {
  HOUSE_ROOM_SIZE,
  houseDoorThreshold,
  houseRoomViews,
  roomViewContains,
} from "@/components/game/housing/house-room-contract";
import {
  findRoomPath,
  furnitureObstacle,
  houseDoorClearanceObstacles,
  houseWindowClearanceObstacles,
  furnitureOperatingObstacle,
  placementPoint,
  roomObstacles,
} from "@/game/house-navigation";
import type { HousePlacement } from "@/components/game/housing/HouseRoomScene";
const items = [
  ["bed", "bed"],
  ["sofa", "seat"],
  ["light", "light"],
  ["toilet", "bathroom"],
  ["shower", "bathroom"],
  ["stove", "kitchen"],
  ["tv", "electronics"],
];
const fixture = items.map(([art_key, slot_type], i): HousePlacement => ({
  id: `item-${i}`,
  item_id: art_key!,
  art_key: art_key!,
  slot_type: slot_type!,
  category: "furniture",
  slot: `slot-${i}`,
  x: 50,
  y: 50,
}));
describe("walkable furniture rearrangement", () => {
  it.each(Object.keys(HOUSE_ROOM_SIZE))(
    "rebuilds a disarranged %s without losing items or blocking the entrance",
    (type) => {
      const plan = planHouseArrangement(type, fixture, []);
      expect(plan).not.toBeNull();
      expect(plan!.map((p) => p.id).sort()).toEqual(fixture.map((p) => p.id).sort());
      const placed = fixture.map((p) => ({ ...p, ...plan!.find((m) => m.id === p.id)! }));
      const [w, d] = HOUSE_ROOM_SIZE[type]!;
      const entrance = houseDoorThreshold(type, w, d);
      for (const item of placed) {
        const views = houseRoomViews(type, w, d, item.floor as 0 | 1);
        const desired =
          item.art_key === "bed"
            ? ["bedroom", "bedroom-2", "bedroom-3"]
            : ["shower", "toilet"].includes(item.art_key)
              ? ["bathroom", "ensuite"]
              : item.art_key === "stove"
                ? ["kitchen"]
                : [];
        if (!views.some((room) => desired.includes(room.id))) continue;
        const point = placementPoint(item, [], w, d);
        expect(
          views.some(
            (room) => desired.includes(room.id) && roomViewContains(room, point[0], point[2]),
          ),
        ).toBe(true);
      }
      const ground = placed.filter((p) => p.floor === 0);
      const obstacles = roomObstacles(type, w, d, ground, []);
      for (const p of ground) {
        const footprint = furnitureObstacle(p, [], w, d);
        expect(
          Math.abs(footprint.x - entrance[0]) >= (footprint.w + 1.12) / 2 + 0.08 ||
            Math.abs(footprint.z - entrance[2]) >= (footprint.d + 0.9) / 2 + 0.08,
        ).toBe(true);
        expect(
          findRoomPath(entrance, placementPoint(p, [], w, d), w, d, obstacles, true),
        ).not.toBeNull();
      }
      for (let a = 0; a < placed.length; a++)
        for (let b = a + 1; b < placed.length; b++) {
          if (placed[a]!.floor !== placed[b]!.floor) continue;
          const x = furnitureObstacle(placed[a]!, [], w, d),
            y = furnitureObstacle(placed[b]!, [], w, d);
          expect(
            Math.abs(x.x - y.x) >= (x.w + y.w) / 2 || Math.abs(x.z - y.z) >= (x.d + y.d) / 2,
          ).toBe(true);
        }
    },
    20000,
  );
  it("separates dining furniture from living-room coffee tables and keeps appliances in the kitchen", () => {
    const layoutItems: HousePlacement[] = [
      {
        id: "sofa",
        item_id: "sofa",
        art_key: "sofa",
        slot_type: "seat",
        category: "furniture",
        slot: "sofa",
      },
      {
        id: "coffee",
        item_id: "coffee-table",
        art_key: "coffee-table",
        slot_type: "table",
        category: "furniture",
        slot: "coffee",
      },
      {
        id: "dining",
        item_id: "dining-table",
        art_key: "dining-table",
        slot_type: "table",
        category: "furniture",
        slot: "dining",
      },
      {
        id: "cooker",
        item_id: "cooker",
        art_key: "cooker",
        slot_type: "kitchen",
        category: "appliance",
        slot: "cooker",
      },
    ];
    const moves = planHouseArrangement("bungalow", layoutItems, []);
    expect(moves).not.toBeNull();
    const [width, depth] = HOUSE_ROOM_SIZE["bungalow"]!;
    const rooms = houseRoomViews("bungalow", width, depth);
    const roomFor = (id: string) => {
      const move = moves!.find((entry) => entry.id === id)!;
      const x = (move.x / 100 - 0.5) * (width - 0.8);
      const z = (0.5 - move.y / 100) * (depth - 0.8);
      return rooms.find((room) => roomViewContains(room, x, z))?.id;
    };
    expect(roomFor("sofa")).toBe("sitting");
    expect(roomFor("coffee")).toBe("sitting");
    expect(roomFor("dining")).toBe("dining");
    expect(roomFor("cooker")).toBe("kitchen");
  });

  it("distributes multiple beds across the available bedrooms", () => {
    const beds: HousePlacement[] = [
      {
        id: "bed-one",
        item_id: "bed",
        art_key: "bed",
        slot_type: "bed",
        category: "furniture",
        slot: "bed-one",
      },
      {
        id: "bed-two",
        item_id: "bed",
        art_key: "bed",
        slot_type: "bed",
        category: "furniture",
        slot: "bed-two",
      },
    ];
    const moves = planHouseArrangement("bungalow", beds, []);
    expect(moves).not.toBeNull();
    const [width, depth] = HOUSE_ROOM_SIZE["bungalow"]!;
    const rooms = houseRoomViews("bungalow", width, depth);
    const bedroomIds = moves!.map((move) => {
      const x = (move.x / 100 - 0.5) * (width - 0.8);
      const z = (0.5 - move.y / 100) * (depth - 0.8);
      return rooms.find((room) => roomViewContains(room, x, z))?.id;
    });
    expect(new Set(bedroomIds).size).toBe(2);
    expect(bedroomIds.every((id) => id === "bedroom" || id === "bedroom-2")).toBe(true);
  });

  it("uses distinct collision envelopes for dining chairs, appliances and bedside tables", () => {
    const [width, depth] = HOUSE_ROOM_SIZE["bungalow"]!;
    const at = (id: string, art_key: string, slot_type: string): HousePlacement => ({
      id,
      item_id: art_key,
      art_key,
      slot_type,
      category: "furniture",
      slot: id,
      x: 50,
      y: 50,
    });
    const chair = furnitureObstacle(at("chair", "dining-chair", "seat"), [], width, depth);
    const fridge = furnitureObstacle(at("fridge", "fridge", "kitchen"), [], width, depth);
    const bedside = furnitureObstacle(at("bedside", "bedside-table", "storage"), [], width, depth);
    expect(chair.w).toBeCloseTo(0.42);
    expect(fridge.w).toBeCloseTo(0.62);
    expect(bedside.w).toBeCloseTo(0.62);
    const bed = furnitureObstacle(at("bed", "bed", "bed"), [], width, depth);
    const sofa = furnitureObstacle(at("sofa", "three-seater-sofa", "seat"), [], width, depth);
    const stove = furnitureObstacle(at("stove", "stove", "kitchen"), [], width, depth);
    const freezer = furnitureObstacle(at("freezer", "deep-freezer", "kitchen"), [], width, depth);
    expect(bed.w).toBeCloseTo(1.176);
    expect(bed.d).toBeCloseTo(2.02275);
    expect(sofa.w).toBeCloseTo(2.28);
    expect(sofa.d).toBeCloseTo(0.64);
    expect(stove.w).toBeCloseTo(0.72);
    expect(freezer.w).toBeCloseTo(0.9);
  });

  it("keeps operating space clear in front of a fridge", () => {
    const items: HousePlacement[] = [
      {
        id: "fridge",
        item_id: "fridge",
        art_key: "fridge",
        slot_type: "kitchen",
        category: "appliance",
        slot: "fridge",
      },
      {
        id: "plant",
        item_id: "plant",
        art_key: "plant",
        slot_type: "decor",
        category: "furniture",
        slot: "plant",
      },
    ];
    const moves = planHouseArrangement("bungalow", items, []);
    expect(moves).not.toBeNull();
    const [width, depth] = HOUSE_ROOM_SIZE["bungalow"]!;
    const fridge = { ...items[0]!, ...moves!.find((move) => move.id === "fridge")! };
    const plant = { ...items[1]!, ...moves!.find((move) => move.id === "plant")! };
    const operating = furnitureOperatingObstacle(fridge, [], width, depth)!;
    const body = furnitureObstacle(plant, [], width, depth);
    expect(
      Math.abs(operating.x - body.x) >= (operating.w + body.w) / 2 ||
        Math.abs(operating.z - body.z) >= (operating.d + body.d) / 2,
    ).toBe(true);
  });

  it("keeps tall wardrobes and refrigerators out of the window glazing zone", () => {
    const items: HousePlacement[] = [
      {
        id: "wardrobe",
        item_id: "wardrobe",
        art_key: "wardrobe",
        slot_type: "storage",
        category: "furniture",
        slot: "wardrobe",
      },
      {
        id: "fridge",
        item_id: "fridge",
        art_key: "fridge",
        slot_type: "kitchen",
        category: "appliance",
        slot: "fridge",
      },
    ];
    const moves = planHouseArrangement("studio-flat", items, []);
    expect(moves).not.toBeNull();
    const [width, depth] = HOUSE_ROOM_SIZE["studio-flat"]!;
    const windows = houseWindowClearanceObstacles("studio-flat", width, depth);
    for (const move of moves!) {
      const item = items.find((entry) => entry.id === move.id)!;
      const body = furnitureObstacle({ ...item, ...move }, [], width, depth);
      expect(
        windows.some(
          (window) =>
            Math.abs(body.x - window.x) < (body.w + window.w) / 2 &&
            Math.abs(body.z - window.z) < (body.d + window.d) / 2,
        ),
      ).toBe(false);
    }
  });

  it("keeps furniture clear of blueprint interior door approaches", () => {
    const items: HousePlacement[] = [
      {
        id: "bed",
        item_id: "bed",
        art_key: "bed",
        slot_type: "bed",
        category: "furniture",
        slot: "bed",
      },
      {
        id: "wardrobe",
        item_id: "wardrobe",
        art_key: "wardrobe",
        slot_type: "furniture",
        category: "furniture",
        slot: "wardrobe",
      },
    ];
    const moves = planHouseArrangement("studio-flat", items, []);
    expect(moves).not.toBeNull();
    const doors = houseDoorClearanceObstacles("studio-flat", 8.6, 6.4);
    const [width, depth] = HOUSE_ROOM_SIZE["studio-flat"]!;
    for (const move of moves!) {
      const item = items.find((entry) => entry.id === move.id)!;
      const body = furnitureObstacle({ ...item, ...move }, [], width, depth);
      expect(
        doors.some(
          (door) =>
            Math.abs(body.x - door.x) < (body.w + door.w) / 2 &&
            Math.abs(body.z - door.z) < (body.d + door.d) / 2,
        ),
      ).toBe(false);
    }
  });

  it("orients beds with the headboard edge against a bedroom wall", () => {
    const bed: HousePlacement = {
      id: "bed-wall-alignment",
      item_id: "bed",
      art_key: "bed",
      slot_type: "bed",
      category: "furniture",
      slot: "bed-wall-alignment",
    };
    const moves = planHouseArrangement("bungalow", [bed], []);
    expect(moves).not.toBeNull();
    const move = moves!.find((entry) => entry.id === bed.id)!;
    const [width, depth] = HOUSE_ROOM_SIZE["bungalow"]!;
    const point = placementPoint({ ...bed, ...move }, [], width, depth);
    const rooms = houseRoomViews("bungalow", width, depth);
    const room = rooms.find(
      (entry) =>
        ["bedroom", "bedroom-2", "bedroom-3"].includes(entry.id) &&
        roomViewContains(entry, point[0], point[2]),
    )!;
    const footprint = furnitureObstacle({ ...bed, ...move }, [], width, depth);
    const rotation = move.rotation_deg * Math.PI / 180;
    const localDepth = move.rotation_deg % 180 === 0 ? footprint.d : footprint.w;
    const backX = point[0] + Math.sin(rotation) * localDepth / 2;
    const backZ = point[2] - Math.cos(rotation) * localDepth / 2;
    const backGap =
      move.rotation_deg === 90
        ? room.maxX - backX
        : move.rotation_deg === 180
          ? room.maxZ - backZ
          : move.rotation_deg === 270
            ? backX - room.minX
            : backZ - room.minZ;
    expect(backGap).toBeLessThan(0.6);
  });


  it("groups bedroom and living furniture by practical use", () => {
    const grouped: HousePlacement[] = [
      { id: "bed", item_id: "bed", art_key: "bed", slot_type: "bed", category: "furniture", slot: "bed" },
      { id: "bedside", item_id: "bedside-table", art_key: "bedside-table", slot_type: "storage", category: "furniture", slot: "bedside" },
      { id: "sofa", item_id: "sofa", art_key: "sofa", slot_type: "seat", category: "furniture", slot: "sofa" },
      { id: "coffee", item_id: "coffee-table", art_key: "coffee-table", slot_type: "table", category: "furniture", slot: "coffee" },
      { id: "tv", item_id: "television", art_key: "television", slot_type: "device", category: "furniture", slot: "tv" },
    ];
    const moves = planHouseArrangement("bungalow", grouped, []);
    expect(moves).not.toBeNull();
    const [width, depth] = HOUSE_ROOM_SIZE["bungalow"]!;
    const byId = (id: string) => {
      const original = grouped.find((item) => item.id === id)!;
      const move = moves!.find((entry) => entry.id === id)!;
      const item = { ...original, ...move };
      return { item, point: placementPoint(item, [], width, depth) };
    };

    const bed = byId("bed"), bedside = byId("bedside");
    const bedAngle = bed.item.rotation_deg * Math.PI / 180;
    const bedSideX = Math.cos(bedAngle), bedSideZ = Math.sin(bedAngle);
    const bedForwardX = -Math.sin(bedAngle), bedForwardZ = Math.cos(bedAngle);
    const bedDx = bedside.point[0] - bed.point[0], bedDz = bedside.point[2] - bed.point[2];
    const bedLateral = Math.abs(bedDx * bedSideX + bedDz * bedSideZ);
    const bedLongitudinal = Math.abs(bedDx * bedForwardX + bedDz * bedForwardZ);
    expect(bedLateral).toBeGreaterThan(0.55);
    expect(bedLongitudinal).toBeLessThan(0.85);

    const sofa = byId("sofa"), coffee = byId("coffee"), tv = byId("tv");
    const sofaAngle = sofa.item.rotation_deg * Math.PI / 180;
    const frontX = -Math.sin(sofaAngle), frontZ = Math.cos(sofaAngle);
    const coffeeDx = coffee.point[0] - sofa.point[0], coffeeDz = coffee.point[2] - sofa.point[2];
    expect(coffeeDx * frontX + coffeeDz * frontZ).toBeGreaterThan(0.45);
    expect(Math.abs(coffeeDx * frontZ - coffeeDz * frontX)).toBeLessThan(0.9);
    const tvDx = tv.point[0] - sofa.point[0], tvDz = tv.point[2] - sofa.point[2];
    expect(tvDx * frontX + tvDz * frontZ).toBeGreaterThan(1.0);
    expect(Math.abs(tvDx * frontZ - tvDz * frontX)).toBeLessThan(1.2);
    const tvAngle = tv.item.rotation_deg * Math.PI / 180;
    const tvFacesSofa = (-Math.sin(tvAngle)) * -frontX + Math.cos(tvAngle) * -frontZ;
    expect(tvFacesSofa).toBeGreaterThan(0.25);
  });

  it("places dining chairs around the table facing the tabletop", () => {
    const grouped: HousePlacement[] = [
      { id: "table", item_id: "dining-table", art_key: "dining-table", slot_type: "table", category: "furniture", slot: "table" },
      { id: "chair-a", item_id: "dining-chair", art_key: "dining-chair", slot_type: "seat", category: "furniture", slot: "chair-a" },
      { id: "chair-b", item_id: "dining-chair", art_key: "dining-chair", slot_type: "seat", category: "furniture", slot: "chair-b" },
    ];
    const moves = planHouseArrangement("bungalow", grouped, []);
    expect(moves).not.toBeNull();
    const [width, depth] = HOUSE_ROOM_SIZE["bungalow"]!;
    const tableMove = moves!.find((entry) => entry.id === "table")!;
    const table = { ...grouped[0]!, ...tableMove };
    const tablePoint = placementPoint(table, [], width, depth);
    for (const original of grouped.slice(1)) {
      const move = moves!.find((entry) => entry.id === original.id)!;
      const chair = { ...original, ...move };
      const chairPoint = placementPoint(chair, [], width, depth);
      const dx = tablePoint[0] - chairPoint[0], dz = tablePoint[2] - chairPoint[2];
      const distance = Math.hypot(dx, dz);
      const angle = move.rotation_deg * Math.PI / 180;
      const facingDot = (dx * -Math.sin(angle) + dz * Math.cos(angle)) / distance;
      expect(distance).toBeGreaterThan(0.55);
      expect(distance).toBeLessThan(1.8);
      expect(facingDot).toBeGreaterThan(0.25);
    }
  });

  it("fails without partial moves when the home cannot fit the furniture", () => {
    const crowded = Array.from({ length: 30 }, (_, i) => ({ ...fixture[0]!, id: `bed-${i}` }));
    expect(planHouseArrangement("shared-room", crowded, [])).toBeNull();
  });
});
