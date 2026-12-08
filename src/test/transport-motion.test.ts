import { describe, expect, it } from "vitest";
import {
  stepTransportMotion,
  transportLean,
  transportWheelRollRate,
  type TransportMotion,
  type TransportMotionConfig,
} from "@/game/transport-motion";

const config: TransportMotionConfig = {
  forwardSpeed: 10,
  reverseSpeed: 3,
  acceleration: 2,
  braking: 4,
  wheelbase: 2,
  maxSteeringAngle: 0.5,
  steeringRate: 2,
  maxStepSeconds: 0.1,
};
const rest: TransportMotion = { x: 0, z: 0, yaw: 0, speed: 0, steering: 0 };
const drive = { throttle: 1, steering: 0, brake: false };
const clear = () => true;

describe("shared transport motion", () => {
  it("accelerates gradually along its forward axis", () => {
    const next = stepTransportMotion(rest, drive, config, 0.1, clear);
    expect(next.speed).toBeCloseTo(0.2);
    expect(next.z).toBeCloseTo(0.01);
    expect(next.x).toBe(0);
  });

  it("brakes before reversing", () => {
    const reverse = { ...drive, throttle: -1 };
    const stopped = stepTransportMotion({ ...rest, speed: 0.2 }, reverse, config, 0.1, clear);
    expect(stopped.speed).toBe(0);
    const next = stepTransportMotion(stopped, reverse, config, 0.1, clear);
    expect(next.speed).toBeLessThan(0);
    expect(next.z).toBeLessThan(stopped.z);
  });

  it("turns only while moving", () => {
    const steering = { ...drive, throttle: 0, steering: 1 };
    expect(stepTransportMotion(rest, steering, config, 0.1, clear).yaw).toBe(0);
    const next = stepTransportMotion({ ...rest, speed: 2 }, { ...drive, steering: 1 }, config, 0.1, clear);
    expect(next.yaw).toBeGreaterThan(0);
    expect(next.x).toBeGreaterThan(0);
  });

  it("rejects a blocked swept pose without moving", () => {
    const next = stepTransportMotion(rest, drive, config, 0.1, () => false);
    expect(next).toEqual(rest);
  });

  it("caps background-tab delays and rejects invalid configuration", () => {
    expect(stepTransportMotion(rest, drive, config, 60, clear)).toEqual(
      stepTransportMotion(rest, drive, config, 0.1, clear),
    );
    expect(() => stepTransportMotion(rest, drive, { ...config, wheelbase: 0 }, 0.1, clear)).toThrow();
  });

  it("derives signed wheel playback from speed and circumference", () => {
    expect(transportWheelRollRate(Math.PI, 0.5, 1)).toBeCloseTo(1);
    expect(transportWheelRollRate(-Math.PI, 0.5, 1)).toBeCloseTo(-1);
    expect(transportWheelRollRate(1, 0, 1)).toBe(0);
  });

  it("bounds motorcycle lean and returns neutral at rest", () => {
    expect(transportLean(10, 2, 9.81, 0.3)).toBeCloseTo(0.3);
    expect(transportLean(10, -2, 9.81, 0.3)).toBeCloseTo(-0.3);
    expect(transportLean(0, 2, 9.81, 0.3)).toBe(0);
  });
});
