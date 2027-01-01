import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TRAVEL_MODES } from "@/lib/transport-service";
import {
  TRIP_CAPACITY,
  TRIP_VEHICLE_MODELS,
  randomNpcPassengers,
  routeLength,
  sampleRoute,
  seatWorldPosition,
  tripUsesVehicle,
  vehicleSeats,
} from "@/game/transport-trip";

describe("transport trip models", () => {
  it("maps every vehicle mode to a GLB that exists in public/", () => {
    for (const [mode, { path }] of Object.entries(TRIP_VEHICLE_MODELS)) {
      expect(path, mode).toMatch(/\.glb$/);
      expect(existsSync(join(process.cwd(), "public", path)), mode).toBe(true);
    }
  });

  it("uses a vehicle for every mode except walking", () => {
    for (const mode of TRAVEL_MODES) {
      expect(tripUsesVehicle(mode), mode).toBe(mode !== "walking");
    }
    expect(Object.keys(TRIP_VEHICLE_MODELS).sort()).toEqual(["car", "danfo", "keke", "okada"]);
  });
});

describe("sampleRoute", () => {
  const route = [
    [0, 0],
    [4, 0],
    [4, 3],
  ] as const;

  it("measures the polyline length", () => {
    expect(routeLength(route)).toBe(7);
  });

  it("starts and ends on the route ends", () => {
    expect(sampleRoute(route, 0)).toMatchObject({ x: 0, z: 0 });
    expect(sampleRoute(route, 1)).toMatchObject({ x: 4, z: 3 });
  });

  it("moves along the route in proportion to distance", () => {
    // 2 of 7 metres is halfway along the first leg.
    const sample = sampleRoute(route, 2 / 7);
    expect(sample.x).toBeCloseTo(2);
    expect(sample.z).toBeCloseTo(0);
  });

  it("faces the direction of travel on each leg", () => {
    // Along +x: forward is (sin yaw, cos yaw) = (1, 0), so yaw = π/2.
    expect(sampleRoute(route, 0.1).yaw).toBeCloseTo(Math.PI / 2);
    // Along +z: yaw = 0.
    expect(sampleRoute(route, 0.9).yaw).toBeCloseTo(0);
  });

  it("clamps progress and ignores non-finite values", () => {
    expect(sampleRoute(route, -1)).toMatchObject({ x: 0, z: 0 });
    expect(sampleRoute(route, 5)).toMatchObject({ x: 4, z: 3 });
    expect(sampleRoute(route, Number.NaN)).toMatchObject({ x: 0, z: 0 });
  });

  it("handles an empty or single-point route", () => {
    expect(sampleRoute([], 0.5)).toMatchObject({ x: 0, z: 0 });
    expect(sampleRoute([[3, 5]], 0.5)).toMatchObject({ x: 3, z: 5 });
  });
});

describe("passengers and seats", () => {
  it("puts 2 to 4 NPC passengers on a keke, leaving the player a seat", () => {
    expect(randomNpcPassengers("keke", () => 0)).toBe(2);
    expect(randomNpcPassengers("keke", () => 0.99)).toBe(2);
  });

  it("gives an okada no NPC passengers, and a car or walk none either", () => {
    expect(randomNpcPassengers("okada", () => 0.99)).toBe(0);
    expect(randomNpcPassengers("car", () => 0.99)).toBe(0);
    expect(randomNpcPassengers("walking", () => 0.99)).toBe(0);
  });

  it("gives a danfo 2 to 4 NPC passengers", () => {
    expect(randomNpcPassengers("danfo", () => 0)).toBe(2);
    expect(randomNpcPassengers("danfo", () => 0.99)).toBe(4);
  });

  it("keeps every passenger seat within the mode's capacity", () => {
    for (const mode of ["keke", "okada", "danfo"] as const) {
      expect(vehicleSeats(mode).passengers.length, mode).toBe(TRIP_CAPACITY[mode]);
    }
  });

  it("turns a seat into a world position using the vehicle's heading", () => {
    // Facing +z (yaw 0): forward seat lands in front of the vehicle.
    expect(seatWorldPosition({ x: 5, z: 1, yaw: 0 }, [0, 2])[0]).toBeCloseTo(5);
    expect(seatWorldPosition({ x: 5, z: 1, yaw: 0 }, [0, 2])[1]).toBeCloseTo(3);
    // Facing +x (yaw π/2): forward seat lands along +x.
    const [x, z] = seatWorldPosition({ x: 0, z: 0, yaw: Math.PI / 2 }, [0, 2]);
    expect(x).toBeCloseTo(2);
    expect(z).toBeCloseTo(0);
  });
});
