import { describe, expect, it } from "vitest";
import {
  HOTEL,
  hotelFloors,
  floorName,
  hotelLobby,
  hotelLeisure,
  hotelPoint,
  hotelRooms,
  hotelRoomsForFloor,
  hotelParking,
  hotelRoute,
  roomNumber,
  stairPath,
  upperStairApproach,
} from "@/game/lagoon-hotel-lot";

describe("Laim Hotel & Suites scene routing", () => {
  it("names each hotel floor by its actual use", () => {
    expect(floorName(0)).toBe("Ground floor");
    expect(floorName(1)).toBe("Guest rooms");
    expect(floorName(2)).toBe("Executive suites");
    expect(floorName(3)).toBe("Guest rooms & gym");
    const gym = hotelLeisure.find((item) => item.id === "gym");
    expect(gym).toBeDefined();
    if (gym) expect(hotelRoute(HOTEL.liftApproach, gym.approach, 3)?.at(-1)).toEqual(gym.approach);
  });
  it("provides separate, walkable leisure rooms with enough depth for equipment", () => {
    expect(hotelLeisure.map((item) => item.id)).toEqual(["gym", "spa", "game"]);
    const gym = hotelLeisure.find((item) => item.id === "gym");
    expect(gym).toBeDefined();
    if (gym) {
      expect(gym.depth).toBeGreaterThanOrEqual(4.0);
      expect(gym.approach[0]).toBeLessThan(9.5);
      expect(hotelRoute(HOTEL.liftApproach, gym.approach, 3)?.at(-1)).toEqual(gym.approach);
    }
  });
  it("provides a full private parking compound with clear arrival access", () => {
    expect(hotelParking).toHaveLength(12);
    expect(new Set(hotelParking.map((spot) => spot.x)).size).toBe(2);
    expect(new Set(hotelParking.map((spot) => spot.z)).size).toBe(6);
    expect(hotelRoute(HOTEL.spawn, HOTEL.porch, "forecourt")).not.toBeNull();
    for (const spot of hotelParking) {
      expect(Math.abs(spot.x) + spot.width / 2).toBeLessThan(20.5);
      expect(spot.z - spot.depth / 2).toBeGreaterThan(-15);
      expect(spot.z + spot.depth / 2).toBeLessThan(18);
    }
  });
  it("connects the drop-off and ground-floor lobby destinations", () => {
    expect(hotelRoute(HOTEL.spawn, HOTEL.porch, "forecourt")).not.toBeNull();
    for (const item of hotelLobby) {
      expect(hotelRoute(HOTEL.lobby, item.approach, 0)?.at(-1), item.label).toEqual(item.approach);
    }
    expect(hotelRoute(HOTEL.lobby, HOTEL.liftApproach, 0)).not.toBeNull();
  });
  it("links every floor through the lift and stairs with aligned landings", () => {
    for (const floor of hotelFloors) {
      expect(hotelRoute(HOTEL.liftApproach, HOTEL.stairs, floor)).not.toBeNull();
      expect(hotelRoute(upperStairApproach, HOTEL.liftApproach, floor)).not.toBeNull();
      const next = hotelFloors[floor + 1];
      if (next !== undefined) {
        const up = stairPath(floor, next);
        expect(up[0]).toEqual(hotelPoint(HOTEL.stairs, floor));
        expect(up.at(-1)).toEqual(hotelPoint(upperStairApproach, next));
        expect(stairPath(next, floor)).toEqual([...up].reverse());
      }
      expect(hotelRoute(HOTEL.liftApproach, HOTEL.liftCabin, floor)).toBeNull();
      expect(hotelRoute(HOTEL.liftApproach, [4.5, -2], floor)).toBeNull();
    }
  });
  it("provides eight rooms on floors one and two and four rooms beside the third-floor gym", () => {
    expect(hotelRooms).toHaveLength(8);
    expect(hotelRooms.filter((room) => room.side === -1)).toHaveLength(4);
    expect(hotelRooms.filter((room) => room.side === 1)).toHaveLength(4);
    expect(hotelRoomsForFloor(1)).toHaveLength(8);
    expect(hotelRoomsForFloor(2)).toHaveLength(8);
    expect(hotelRoomsForFloor(3)).toHaveLength(4);
    expect(hotelLeisure.filter((item) => item.id === "gym")).toHaveLength(1);
    for (const floor of [1, 2, 3] as const) {
      const rooms = hotelRoomsForFloor(floor);
      for (const room of rooms) {
        expect(roomNumber(floor, room.index)).toBe(floor * 100 + room.index + 1);
        expect(hotelRoute(HOTEL.liftApproach, room.approach, floor)?.at(-1)).toEqual(room.approach);
        expect(hotelRoute(room.approach, upperStairApproach, floor)).not.toBeNull();
      }
      expect(hotelRoute(HOTEL.liftApproach, [-5, -3], floor)).toBeNull();
    }
  });
});
