import { describe, expect, it } from "vitest";
import {
  findRoomPath,
  furnitureInteractionPoint,
  furnitureObstacle,
  furnitureOperatingObstacle,
  furnitureSeatedPose,
  facingTowardFurniture,
  placementPoint,
  houseDoorClearanceObstacles,
  houseWindowClearanceObstacles,
  furnitureBlocksWindow,
  roomObstacles,
  type RoomPoint,
} from "@/game/house-navigation";
import { housePartitionSegments } from "@/components/game/housing/house-room-contract";
describe("house navigation", () => {
  it("routes through the doorway rather than crossing partitions", () => {
    const obstacles = roomObstacles("mini-flat", 9, 6.8, [], []);
    const path = findRoomPath([-3, 0.06, 2], [-3, 0.06, -2], 9, 6.8, obstacles)!;
    expect(path).not.toBeNull();
    for (const point of path)
      for (const wall of housePartitionSegments("mini-flat", 9, 6.8)) {
        expect(
          Math.abs(point[0] - wall.position[0]) < wall.size[0] / 2 + 0.19 &&
            Math.abs(point[2] - wall.position[2]) < wall.size[2] / 2 + 0.19,
        ).toBe(false);
      }
    expect(path.some((p) => Math.abs(p[0] + 2.25) < 0.6 && Math.abs(p[2]) < 0.3)).toBe(true);
  });
  it("derives interior door approach zones from each architectural blueprint", () => {
    const studio = houseDoorClearanceObstacles("studio-flat", 8.6, 6.4);
    expect(studio).toHaveLength(1);
    expect(studio[0]!.w).toBeCloseTo(1.8);
    expect(studio[0]!.d).toBeCloseTo(1.4);
    const bungalow = houseDoorClearanceObstacles("bungalow", 14, 11.2);
    expect(bungalow.length).toBeGreaterThan(3);
    expect(bungalow.every((door) => door.wall)).toBe(true);
  });
  it("derives window clearance from rendered blueprint openings", () => {
    const studio = houseWindowClearanceObstacles("studio-flat", 8.6, 6.4);
    expect(studio).toHaveLength(2);
    expect(studio[0]!.x).toBeCloseTo(-8.6 / 2 + 0.42);
    expect(studio[0]!.d).toBeCloseTo(6.4 * 0.22 + 0.24);
    expect(houseWindowClearanceObstacles("duplex", 14, 11.2, 1)).toHaveLength(2);
  });
  it("distinguishes tall items from low furniture near windows", () => {
    const item = (art_key: string) => ({
      id: art_key,
      item_id: art_key,
      art_key,
      slot_type: "storage",
      category: "furniture",
      slot: art_key,
    });
    expect(furnitureBlocksWindow(item("wardrobe"))).toBe(true);
    expect(furnitureBlocksWindow(item("fridge"))).toBe(true);
    expect(furnitureBlocksWindow(item("sofa"))).toBe(false);
    expect(furnitureBlocksWindow(item("bed"))).toBe(false);
  });
  it("reserves operating clearance in front of appliances and wardrobes", () => {
    const base = {
      id: "fridge",
      item_id: "fridge",
      art_key: "fridge",
      slot_type: "kitchen",
      category: "appliance",
      slot: "fridge",
      x: 50,
      y: 50,
      rotation_deg: 0,
    } as const;
    const body = furnitureObstacle(base, [], 14, 11.2);
    const operating = furnitureOperatingObstacle(base, [], 14, 11.2)!;
    expect(operating.w).toBeCloseTo(body.w);
    expect(operating.d).toBeCloseTo(body.d + 0.75);
    expect(operating.z).toBeCloseTo(body.z + 0.375);
    const rotated = furnitureOperatingObstacle({ ...base, rotation_deg: 90 }, [], 14, 11.2)!;
    expect(rotated.w).toBeCloseTo(body.d + 0.75);
    expect(rotated.d).toBeCloseTo(body.w);
    // The scene applies -rotation_deg to the furniture group, so local +Z
    // (the fridge front) points toward world -X at 90 degrees.
    expect(rotated.x).toBeCloseTo(body.x - 0.375);
    expect(rotated.z).toBeCloseTo(body.z);
  });
  it("reserves only model-supported operating zones", () => {
    const at = (art_key: string) => ({
      id: art_key,
      item_id: art_key,
      art_key,
      slot_type: "furniture",
      category: "furniture",
      slot: art_key,
      x: 50,
      y: 50,
    });
    const stove = furnitureOperatingObstacle(at("stove"), [], 14, 11.2);
    const stoveBody = furnitureObstacle(at("stove"), [], 14, 11.2);
    expect(stove).not.toBeNull();
    expect(stove!.w).toBeCloseTo(stoveBody.w);
    expect(stove!.d).toBeCloseTo(stoveBody.d + 0.75);
    expect(furnitureOperatingObstacle(at("deep-freezer"), [], 14, 11.2)).toBeNull();
    expect(furnitureOperatingObstacle(at("dining-table"), [], 14, 11.2)).toBeNull();
  });
  it("reserves chair pull-back behind its backrest and multi-gym access in front of the seat", () => {
    const at = (art_key: string) => ({
      id: art_key,
      item_id: art_key,
      art_key,
      slot_type: "furniture",
      category: "furniture",
      slot: art_key,
      x: 50,
      y: 50,
    });
    const chair = furnitureOperatingObstacle(at("dining-chair"), [], 14, 11.2)!;
    const chairBody = furnitureObstacle(at("dining-chair"), [], 14, 11.2);
    expect(chair.w).toBeCloseTo(chairBody.w);
    expect(chair.d).toBeCloseTo(chairBody.d + 0.75);
    expect(chair.z).toBeCloseTo(chairBody.z - 0.375);
    const rotatedChair = furnitureOperatingObstacle(
      { ...at("dining-chair"), rotation_deg: 90 },
      [],
      14,
      11.2,
    )!;
    // The chair's local -Z backrest side rotates toward world +X at 90 degrees.
    expect(rotatedChair.x).toBeCloseTo(chairBody.x + 0.375);
    expect(rotatedChair.z).toBeCloseTo(chairBody.z);
    const machine = furnitureOperatingObstacle(at("multi-gym-machine"), [], 14, 11.2)!;
    const machineBody = furnitureObstacle(at("multi-gym-machine"), [], 14, 11.2);
    expect(machine.d).toBeCloseTo(machineBody.d + 0.9);
    expect(machine.z).toBeCloseTo(machineBody.z + 0.45);
  });
  it("places seated avatars on the rendered sofa and toilet seats", () => {
    const at = (art_key: string) => ({
      id: art_key,
      item_id: art_key,
      art_key,
      slot_type: "furniture",
      category: "furniture",
      slot: art_key,
      x: 50,
      y: 50,
    });
    const sofa = furnitureSeatedPose(at("sofa"), [], 14, 11.2)!;
    const sofaCentre = placementPoint(at("sofa"), [], 14, 11.2);
    expect(sofa.position[2]).toBeCloseTo(sofaCentre[2] + 0.06);
    expect(sofa.position[1]).toBeCloseTo(0.018);
    expect(sofa.facing).toBe("south");
    const toilet = furnitureSeatedPose(at("toilet"), [], 14, 11.2)!;
    const toiletCentre = placementPoint(at("toilet"), [], 14, 11.2);
    expect(toilet.position[1]).toBeCloseTo(0.023);
    expect(toilet.position[2]).toBeCloseTo(toiletCentre[2] + 0.1);
    expect(toilet.facing).toBe("south");
  });
  it("adjusts seated actor height for avatar stature", () => {
    const sofa = {
      id: "sofa", item_id: "sofa", art_key: "sofa", slot_type: "furniture",
      category: "furniture", slot: "sofa", x: 50, y: 50,
    };
    const short = furnitureSeatedPose(sofa, [], 14, 11.2, 1.7 * 0.92)!;
    const tall = furnitureSeatedPose(sofa, [], 14, 11.2, 1.7 * 1.06)!;
    expect(short.position[1]).toBeCloseTo(0.46 - 1.7 * 0.92 * 0.26);
    expect(tall.position[1]).toBeCloseTo(0.46 - 1.7 * 1.06 * 0.26);
  });
  it("positions computer users beyond the desk front and facing its monitor", () => {
    const computer = {
      id: "computer",
      item_id: "computer",
      art_key: "computer",
      slot_type: "furniture",
      category: "furniture",
      slot: "computer",
      x: 50,
      y: 50,
    };
    const centre = placementPoint(computer, [], 14, 11.2);
    const pose = furnitureSeatedPose(computer, [], 14, 11.2)!;
    expect(pose.position[2]).toBeCloseTo(centre[2] + 0.72);
    expect(pose.position[1]).toBeCloseTo(0.078);
    const footprint = furnitureObstacle(computer, [], 14, 11.2);
    expect(footprint.w).toBeCloseTo(0.98);
    expect(footprint.d).toBeCloseTo(1.29);
    expect(footprint.z).toBeCloseTo(centre[2] + 0.365);
    const rotated = furnitureSeatedPose({ ...computer, rotation_deg: 90 }, [], 14, 11.2)!;
    expect(rotated.position[0]).toBeCloseTo(centre[0] - 0.72);
    expect(rotated.facing).toBe("east");
  });
  it("faces the avatar toward the furniture after reaching its operating side", () => {
    expect(facingTowardFurniture([0, 0.06, 1], [0, 0.06, 0])).toBe("north");
    expect(facingTowardFurniture([-1, 0.06, 0], [0, 0.06, 0])).toBe("east");
    expect(facingTowardFurniture([1, 0.06, 0], [0, 0.06, 0])).toBe("west");
    expect(facingTowardFurniture([0, 0.06, -1], [0, 0.06, 0])).toBe("south");
    // Equal diagonal deltas retain the existing Z-axis tie-break.
    expect(facingTowardFurniture([-1, 0.06, 1], [0, 0.06, 0])).toBe("north");
  });
  it("routes interaction toward the furniture's operating side", () => {
    const at = (art_key: string) => ({
      id: art_key,
      item_id: art_key,
      art_key,
      slot_type: "furniture",
      category: "furniture",
      slot: art_key,
      x: 50,
      y: 50,
    });
    const fridge = at("fridge");
    const centre = placementPoint(fridge, [], 14, 11.2);
    const approach = furnitureInteractionPoint(fridge, [], 14, 11.2);
    expect(approach[0]).toBeCloseTo(centre[0]);
    expect(approach[2]).toBeGreaterThan(centre[2]);
    expect(furnitureInteractionPoint(at("sofa"), [], 14, 11.2)).toEqual(
      placementPoint(at("sofa"), [], 14, 11.2),
    );
  });
  it("uses the fallback geometry footprint for a three-seater sofa", () => {
    const placement = {
      id: "sofa",
      item_id: "three-seater-sofa",
      art_key: "three-seater-sofa",
      slot_type: "seat",
      category: "furniture",
      slot: "sofa",
      x: 50,
      y: 50,
    } as const;
    const obstacle = furnitureObstacle(placement, [], 14, 11.2);
    expect(obstacle.w).toBeCloseTo(2.28);
    expect(obstacle.d).toBeCloseTo(0.64);
  });
  it("stops next to furniture rather than walking into it", () => {
    const obstacle = { x: 1, z: 1, w: 1.4, d: 2 };
    const path = findRoomPath([-2, 0.06, 0], [1, 0.06, 1], 7, 6, [obstacle], true)!;
    expect(path).not.toBeNull();
    for (const [x, , z] of path)
      expect(Math.abs(x - 1) < 0.89 && Math.abs(z - 1) < 1.19).toBe(false);
  });
  it("rejects unreachable destinations and out of room taps", () => {
    const start: RoomPoint = [-2, 0.06, 0];
    expect(findRoomPath(start, [2, 0.06, 0], 6, 6, [{ x: 0, z: 0, w: 0.2, d: 6 }])).toBeNull();
    expect(findRoomPath(start, [99, 0.06, 0], 6, 6, [])).toBeNull();
    expect(findRoomPath(start, [NaN, 0.06, 0], 6, 6, [])).toBeNull();
  });
});

it("will not interact through a wall when the other room is inaccessible", () => {
  expect(
    findRoomPath(
      [-1, 0.06, 0],
      [0.5, 0.06, 0],
      6,
      6,
      [{ x: 0, z: 0, w: 0.12, d: 6, wall: true }],
      true,
    ),
  ).toBeNull();
});
