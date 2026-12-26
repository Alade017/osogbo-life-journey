import { describe, expect, it } from "vitest";
import {
  HOTEL,
  hotelFloors,
  floorName,
  hotelLobby,
  hotelLeisure,
  hotelPoint,
  hotelRooms,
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
    expect(floorName(3)).toBe("Leisure floor");
    for (const item of hotelLeisure) {
      expect(hotelRoute(HOTEL.liftApproach, item.approach, 3)?.at(-1), item.label).toEqual(item.approach);
    }
  });
  it("provides separate, walkable leisure rooms with enough depth for equipment", () => {
    expect(hotelLeisure.map((item) => item.id)).toEqual(["gym", "spa", "game"]);
    for (const item of hotelLeisure) {
      expect(item.depth).toBeGreaterThanOrEqual(2.2);
      expect(item.approach[0]).toBeLessThan(9.5);
      expect(hotelRoute(HOTEL.liftApproach, item.approach, 3)?.at(-1), item.label).toEqual(item.approach);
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
  it("connects every guest room without allowing travel through room walls", () => {
    const numbers = new Set<number>();
    for (const floor of [1, 2] as const) {
      for (const room of hotelRooms) {
        numbers.add(roomNumber(floor, room.index));
        expect(hotelRoute(HOTEL.liftApproach, room.approach, floor)?.at(-1)).toEqual(room.approach);
        expect(hotelRoute(room.approach, upperStairApproach, floor)).not.toBeNull();
      }
      expect(hotelRoute(HOTEL.liftApproach, [-5, -3], floor)).toBeNull();
    }
    expect(numbers.size).toBe(6);
  });
});
