import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import {
  blendFor,
  easeBlend,
  PITCH_DISTANCE_BLEND,
  TwinCameraBlend,
} from "@/components/3d/camera-transitions";

describe("camera easing", () => {
  it("matches each named curve at its midpoint", () => {
    expect(easeBlend("linear", 0.5)).toBeCloseTo(0.5, 6);
    expect(easeBlend("ease-in", 0.5)).toBeCloseTo(0.25, 6);
    expect(easeBlend("ease-out", 0.5)).toBeCloseTo(0.75, 6);
    expect(easeBlend("ease-in-out", 0.5)).toBeCloseTo(0.5, 6);
    expect(easeBlend("smoothstep", 0.5)).toBeCloseTo(0.5, 6);
  });

  it("starts at 0, ends at 1, and clamps out-of-range input", () => {
    for (const curve of ["linear", "ease-in", "ease-out", "ease-in-out", "smoothstep"] as const) {
      expect(easeBlend(curve, 0)).toBeCloseTo(0, 6);
      expect(easeBlend(curve, 1)).toBeCloseTo(1, 6);
      expect(easeBlend(curve, 2)).toBeCloseTo(1, 6);
      expect(easeBlend(curve, -1)).toBeCloseTo(0, 6);
    }
    expect(easeBlend("instant", 0.1)).toBe(0);
    expect(easeBlend("instant", 1)).toBe(1);
  });
});

describe("scene blend matrix", () => {
  it("uses the spec's outdoor-to-indoor row for street to home", () => {
    expect(blendFor("street", "home")).toEqual({ duration: 0.3, curve: "ease-out" });
    expect(blendFor("home", "street")).toBeNull();
  });
});

describe("TwinCameraBlend", () => {
  it("moves from the start pose to the live target over the spec's duration", () => {
    const start = { position: new Vector3(0, 0, 0), target: new Vector3(0, 0, 0) };
    const target = { position: new Vector3(10, 0, 0), target: new Vector3(10, 0, 0) };
    const blend = new TwinCameraBlend(start, () => target, PITCH_DISTANCE_BLEND);
    expect(blend.done).toBe(false);
    const mid = blend.step(0.15);
    expect(mid.position.x).toBeGreaterThan(0);
    expect(mid.position.x).toBeLessThan(10);
    const end = blend.step(0.2);
    expect(end.position.x).toBeCloseTo(10, 6);
    expect(blend.done).toBe(true);
  });

  it("follows a moving target instead of the position it had when the blend started", () => {
    const start = { position: new Vector3(0, 0, 0), target: new Vector3(0, 0, 0) };
    const live = { position: new Vector3(0, 0, 0), target: new Vector3(0, 0, 0) };
    const blend = new TwinCameraBlend(start, () => live, PITCH_DISTANCE_BLEND);
    live.position.set(0, 5, 0);
    const end = blend.step(1);
    expect(end.position.y).toBeCloseTo(5, 6);
  });

  it("keeps its own copy of the start pose", () => {
    const start = { position: new Vector3(1, 1, 1), target: new Vector3(1, 1, 1) };
    const fixed = { position: new Vector3(1, 1, 1), target: new Vector3(1, 1, 1) };
    const blend = new TwinCameraBlend(start, () => fixed, PITCH_DISTANCE_BLEND);
    start.position.set(9, 9, 9);
    expect(blend.step(0.01).position.x).toBeCloseTo(1, 1);
  });
});
