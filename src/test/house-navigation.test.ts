import { describe, expect, it } from "vitest";
import { findRoomPath, roomObstacles, type RoomPoint } from "@/game/house-navigation";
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

  it("keeps furniture obstacles on their authored floor", () => {
    const placements = [
      { id: "ground-bed", item_id: "starter-bed", art_key: "starter-bed", slot_type: "bed", category: "furniture", slot: "ground-bed", x: 20, y: 25, floor: 0 },
      { id: "upper-bed", item_id: "starter-bed", art_key: "starter-bed", slot_type: "bed", category: "furniture", slot: "upper-bed", x: 80, y: 75, floor: 1 },
    ];
    const ground = roomObstacles("duplex", 12, 9, placements, []);
    const upper = roomObstacles("duplex", 12, 9, placements, [], 1);
    expect(ground.some((obstacle) => Math.abs(obstacle.x + 3.6) < 1e-6 && Math.abs(obstacle.z + 2.25) < 1e-6)).toBe(true);
    expect(ground.some((obstacle) => Math.abs(obstacle.x - 3.6) < 1e-6 && Math.abs(obstacle.z - 2.25) < 1e-6)).toBe(false);
    expect(upper.some((obstacle) => obstacle.x === 3.6 && obstacle.z === 2.25)).toBe(true);
    expect(upper.some((obstacle) => obstacle.x === -3.6 && obstacle.z === -2.25)).toBe(false);
  });
});
