import { describe, expect, it } from "vitest";
import { INRIDE_APPROACH_SHARE } from "./inride";
import { INRIDE_DESTINATION_X, INRIDE_PICKUP_X, INRIDE_SPAWN_X, inRidePose } from "./inride-motion";

describe("inRidePose", () => {
  it("hides the car before a driver is assigned", () => {
    expect(inRidePose("searching", 0)).toMatchObject({ carVisible: false, rider: "pickup" });
    expect(inRidePose("counter_offer", 0)).toMatchObject({ carVisible: false, rider: "pickup" });
  });

  it("drives the car from the spawn point to the rider as the approach runs", () => {
    const start = inRidePose("driver_en_route", 0);
    const half = inRidePose("driver_en_route", INRIDE_APPROACH_SHARE / 2);
    const end = inRidePose("driver_en_route", INRIDE_APPROACH_SHARE);
    expect(start.carX).toBe(INRIDE_SPAWN_X);
    expect(half.carX).toBeGreaterThan(INRIDE_SPAWN_X);
    expect(half.carX).toBeLessThan(INRIDE_PICKUP_X);
    expect(end.carX).toBe(INRIDE_PICKUP_X);
    expect(end.moving).toBe(false);
    expect(start.doorOpen).toBe(false);
  });

  it("opens the door once the driver has arrived and keeps the rider at the pickup", () => {
    expect(inRidePose("driver_arrived", 0.3)).toMatchObject({
      carX: INRIDE_PICKUP_X,
      doorOpen: true,
      moving: false,
      rider: "pickup",
    });
  });

  it("carries the rider to the destination during the ride", () => {
    const begin = inRidePose("riding", INRIDE_APPROACH_SHARE);
    const end = inRidePose("riding", 1);
    expect(begin.carX).toBe(INRIDE_PICKUP_X);
    expect(begin.rider).toBe("inside");
    expect(end.carX).toBe(INRIDE_DESTINATION_X);
    expect(end.moving).toBe(false);
  });

  it("parks the car at the destination with the door open once completed", () => {
    expect(inRidePose("completed", 1)).toMatchObject({
      carX: INRIDE_DESTINATION_X,
      doorOpen: true,
      rider: "destination",
    });
  });
});
