import { describe, expect, it } from "vitest";
import {
  STREET_DOOR_FRONT,
  STREET_OBSTACLES,
  STREET_PEDESTRIANS,
  STREET_DRIVER_SPOT,
  canWalkOnStreet,
  findStreetPath,
  nextDriverTarget,
} from "@/game/osun-mall-street-layout";
import {
  INRIDE_RIDE_SECONDS,
  INRIDE_SEARCH_SECONDS,
  inRideProgress,
  isActiveInRideStatus,
  minimumInRideOffer,
  type InRideTrip,
} from "@/game/inride";

function trip(overrides: Partial<InRideTrip>): InRideTrip {
  return {
    id: "trip",
    status: "searching",
    pickupName: "Osun Mall",
    destinationName: "Town market",
    suggestedMinor: 1000,
    offerMinor: 1000,
    counterMinor: null,
    agreedMinor: null,
    createdAt: "2026-10-23T10:00:00Z",
    agreedAt: null,
    arrivedAt: null,
    ridingAt: null,
    ...overrides,
  };
}

describe("street outside the Osun Mall", () => {
  it("lets visitors stand in front of the door, and at the rider's stand", () => {
    expect(canWalkOnStreet(STREET_DOOR_FRONT)).toBe(true);
    expect(canWalkOnStreet(STREET_DRIVER_SPOT)).toBe(true);
  });

  it("keeps everyone off the kiosks, the stand and the shelter", () => {
    for (const rect of STREET_OBSTACLES) {
      const centre: [number, number] = [(rect.minX + rect.maxX) / 2, (rect.minZ + rect.maxZ) / 2];
      expect(canWalkOnStreet(centre), rect.id).toBe(false);
    }
  });

  it("keeps pedestrians on walkable spots", () => {
    for (const spot of STREET_PEDESTRIANS)
      expect(canWalkOnStreet(spot), JSON.stringify(spot)).toBe(true);
  });

  it("finds a route from the door to the rider's stand around the obstacles", () => {
    const path = findStreetPath(STREET_DOOR_FRONT, STREET_DRIVER_SPOT);
    expect(path).not.toBeNull();
    expect(path?.at(-1)).toEqual(STREET_DRIVER_SPOT);
    for (const point of path ?? []) expect(canWalkOnStreet(point)).toBe(true);
  });
});

describe("InRide", () => {
  it("accepts offers from 70% of the suggested fare", () => {
    expect(minimumInRideOffer(1000)).toBe(700);
    expect(minimumInRideOffer(999)).toBe(700);
  });

  it("treats only trips still in progress as active", () => {
    expect(isActiveInRideStatus("searching")).toBe(true);
    expect(isActiveInRideStatus("driver_arrived")).toBe(true);
    expect(isActiveInRideStatus("completed")).toBe(false);
    expect(isActiveInRideStatus("cancelled")).toBe(false);
  });

  it("moves the car from the rider's place to the destination and stops at arrival", () => {
    const at = Date.parse("2026-10-23T10:00:00Z");
    const approaching = trip({ status: "driver_en_route", agreedAt: "2026-10-23T10:00:00Z" });
    expect(inRideProgress(approaching, at)).toBe(0);
    expect(inRideProgress(approaching, at + 30_000)).toBeCloseTo(0.3);
    const riding = trip({ status: "riding", ridingAt: "2026-10-23T10:00:00Z" });
    expect(inRideProgress(riding, at + INRIDE_RIDE_SECONDS * 1000)).toBe(1);
    expect(inRideProgress(trip({ status: "completed" }), at)).toBe(1);
    expect(INRIDE_SEARCH_SECONDS).toBe(10);
  });
});

describe("nextDriverTarget", () => {
  it("does nothing when no ride is assigned", () => {
    expect(nextDriverTarget(null, [1, 1], false)).toBeNull();
  });

  it("keeps the old target while the visitor is still walking", () => {
    expect(nextDriverTarget([0, 0], [3, 3], true)).toEqual([0, 0]);
  });

  it("moves the target to the visitor once they stop", () => {
    expect(nextDriverTarget([0, 0], [3, 3], false)).toEqual([3, 3]);
  });

  it("ignores small moves so the rider does not restart its walk", () => {
    expect(nextDriverTarget([0, 0], [0.1, 0.1], false)).toEqual([0, 0]);
  });
});

it("keeps the entrance and driver accessible around the new frontage railings", () => {
  const from: [number, number] = [0, -3.4];
  expect(findStreetPath(from, [0, 1])).not.toBeNull();
  expect(findStreetPath(from, STREET_DRIVER_SPOT)).not.toBeNull();
  expect(canWalkOnStreet([-4, -3.1])).toBe(false);
  expect(canWalkOnStreet([4, -3.1])).toBe(false);
});
