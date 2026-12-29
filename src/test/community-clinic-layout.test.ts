import { expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { clinicPath } from "@/game/clinic-navigation";
import {
  CLINIC_BUILDING,
  CLINIC_CORRIDORS,
  CLINIC_ENTRY,
  CLINIC_FIXTURE_ROOMS,
  CLINIC_MAP_ACTION_IDS,
  CLINIC_PARKING,
  CLINIC_ROOM_ACTIONS,
  CLINIC_ROOMS,
  CLINIC_SPAWN,
  CLINIC_EXTERIOR,
  CLINIC_WALLS,
  clinicGateOpen,
  clinicRoomAt,
} from "@/game/community-clinic-layout";

it("models all blueprint-labelled clinical spaces inside one single-storey shell", () => {
  expect(CLINIC_ROOMS).toHaveLength(6);
  expect(CLINIC_BUILDING.width).toBe(20);
  expect(CLINIC_BUILDING.depth).toBe(24);
  for (const room of CLINIC_ROOMS) {
    expect(room.x).toBeGreaterThanOrEqual(-CLINIC_BUILDING.width / 2);
    expect(room.x + room.width).toBeLessThanOrEqual(CLINIC_BUILDING.width / 2);
    expect(room.z).toBeGreaterThanOrEqual(-CLINIC_BUILDING.depth / 2);
    expect(room.z + room.depth).toBeLessThanOrEqual(CLINIC_BUILDING.depth / 2);
    expect(clinicRoomAt(room.approach[0], room.approach[1])?.id).toBe(room.id);
    expect(room.door.width).toBeGreaterThanOrEqual(1.8);
  }
});

it("keeps the north and south corridors, connector and entrance lobby clear of rooms", () => {
  expect(CLINIC_CORRIDORS).toHaveLength(3);
  for (const room of CLINIC_ROOMS)
    for (const corridor of CLINIC_CORRIDORS)
      expect(
        room.x + room.width <= corridor.x ||
          room.x >= corridor.x + corridor.width ||
          room.z + room.depth <= corridor.z ||
          room.z >= corridor.z + corridor.depth,
      ).toBe(true);
  expect(CLINIC_CORRIDORS.every((corridor) => Math.min(corridor.width, corridor.depth) >= 3)).toBe(
    true,
  );
  // Only the outer walls remain: every wall lies on the building's outside edge.
  expect(CLINIC_WALLS.length).toBeGreaterThan(0);
  for (const wall of CLINIC_WALLS) {
    const onOuterEdge =
      Math.abs(wall.z + wall.depth / 2) === CLINIC_BUILDING.depth / 2 ||
      Math.abs(wall.x + wall.width / 2) === CLINIC_BUILDING.width / 2 ||
      Math.abs(Math.abs(wall.z + wall.depth / 2) - CLINIC_BUILDING.depth / 2) < 0.01 ||
      Math.abs(Math.abs(wall.x + wall.width / 2) - CLINIC_BUILDING.width / 2) < 0.01;
    expect(onOuterEdge).toBe(true);
  }
  expect(clinicRoomAt(CLINIC_SPAWN[0], CLINIC_SPAWN[1])).toBeUndefined();
});

it("leaves every authored room door and the main public entrance physically open", () => {
  const coversPoint = (wall: (typeof CLINIC_WALLS)[number], x: number, z: number) =>
    x >= wall.x && x <= wall.x + wall.width && z >= wall.z && z <= wall.z + wall.depth;
  for (const room of CLINIC_ROOMS) {
    expect(
      CLINIC_WALLS.some((wall) => coversPoint(wall, room.door.center[0], room.door.center[1])),
      room.id + " door must not be sealed by a shared partition",
    ).toBe(false);
  }
  expect(
    CLINIC_WALLS.some((wall) => coversPoint(wall, CLINIC_ENTRY.x, CLINIC_BUILDING.depth / 2)),
    "main entrance must open into the entrance lobby",
  ).toBe(false);
});

it("uses full-height clinic partitions and accessible room door widths", () => {
  expect(CLINIC_BUILDING.cutawayWallHeight).toBeGreaterThanOrEqual(3);
  for (const room of CLINIC_ROOMS) expect(room.door.width).toBeGreaterThanOrEqual(1.8);
});

it("maps every existing clinic landmark action to a visitor-facing room", () => {
  const mapped = new Set(Object.values(CLINIC_ROOM_ACTIONS).flat());
  const clinic = town.landmarks.find((landmark) => landmark.id === "community-clinic");
  expect(clinic?.actions.map((action) => action.id).sort()).toEqual(
    [...CLINIC_MAP_ACTION_IDS].sort(),
  );
  for (const actionId of CLINIC_MAP_ACTION_IDS) expect(mapped.has(actionId), actionId).toBe(true);
  expect(CLINIC_ROOM_ACTIONS["reception"]).toContain("clinic-information");
  expect(CLINIC_ROOM_ACTIONS["reception"]).toContain("clinic-careers");
  expect(CLINIC_ROOM_ACTIONS["reception"]).toContain("clinic-waiting-area");
  expect(CLINIC_ROOM_ACTIONS["reception"]).toContain("clinic-wellness");
});

it("keeps the reception check-in counter mapped and reachable from the public entrance", () => {
  const reception = CLINIC_ROOMS.find((room) => room.id === "reception");
  expect(reception).toBeDefined();
  expect(reception!.approach).toEqual([-4.8, 7.48]);
  expect(CLINIC_FIXTURE_ROOMS["clinic-reception"]).toBe("reception");
  expect(clinicPath(CLINIC_SPAWN, reception!.approach)).not.toBeNull();
});

it("maps each clickable clinical fixture to a real room and retains the compound parking bays", () => {
  const fixtures = getLocationVenueDesign("community-clinic", "Community Clinic").fixtures;
  expect(Object.keys(CLINIC_FIXTURE_ROOMS)).toHaveLength(10);
  expect(fixtures.map((fixture) => fixture.id).sort()).toEqual(
    Object.keys(CLINIC_FIXTURE_ROOMS).sort(),
  );
  for (const roomId of Object.values(CLINIC_FIXTURE_ROOMS))
    expect(CLINIC_ROOMS.some((room) => room.id === roomId)).toBe(true);
  expect(CLINIC_PARKING).toHaveLength(4);
});

it("opens a yard gate only while the player or an NPC is close to it", () => {
  const gate = [CLINIC_EXTERIOR.visitorGateX, CLINIC_EXTERIOR.yardDepth / 2] as const;
  expect(clinicGateOpen(gate, [[gate[0], gate[1] - 2]])).toBe(true);
  expect(clinicGateOpen(gate, [[gate[0], gate[1] - 9]])).toBe(false);
  expect(clinicGateOpen(gate, [])).toBe(false);
});
