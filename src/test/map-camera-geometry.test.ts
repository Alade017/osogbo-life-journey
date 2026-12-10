import { describe, expect, it } from "vitest";
import { OrthographicCamera } from "three";
import {
  MAP_VIEW_GROUND_PROJECTION,
  mapCameraFrame,
  mapCameraPanLimits,
} from "@/components/map/map-camera-geometry";

describe("map viewport framing", () => {
  for (const [width, height] of [[390, 844], [430, 932], [1440, 900]] as const) {
    it(`fits the complete city at the default overview on ${width}x${height}`, () => {
      const cityWidth = 40;
      const cityDepth = 24;
      const frame = mapCameraFrame(cityWidth, cityDepth, width, height);
      const visibleWidth = (frame.right - frame.left) / frame.minZoom;
      const visibleGroundDepth =
        (frame.top - frame.bottom) / (frame.minZoom * MAP_VIEW_GROUND_PROJECTION);
      expect(frame.minZoom).toBe(1);
      expect(visibleWidth).toBeGreaterThanOrEqual(cityWidth);
      expect(visibleGroundDepth).toBeGreaterThanOrEqual(cityDepth);
    });
  }
});

describe("map camera pan limits", () => {
  it("keeps the camera centred while the portrait viewport is wider in ground-depth than the city", () => {
    const frame = mapCameraFrame(40, 24, 390, 844);
    const camera = new OrthographicCamera(
      frame.left,
      frame.right,
      frame.top,
      frame.bottom,
      0.1,
      1000,
    );
    camera.zoom = frame.minZoom;
    expect(mapCameraPanLimits(40, 24, camera)).toEqual({ x: 0, z: 0 });
  });

  it("allows panning only after the visible viewport is smaller than the city", () => {
    const frame = mapCameraFrame(40, 24, 1440, 900);
    const camera = new OrthographicCamera(
      frame.left,
      frame.right,
      frame.top,
      frame.bottom,
      0.1,
      1000,
    );
    camera.zoom = frame.minZoom * 2;
    const limits = mapCameraPanLimits(40, 24, camera);
    expect(limits.x).toBeGreaterThanOrEqual(0);
    expect(limits.z).toBeGreaterThanOrEqual(0);
    expect(limits.x + (frame.right - frame.left) / (2 * camera.zoom)).toBeCloseTo(20);
    expect(
      limits.z + (frame.top - frame.bottom) / (2 * camera.zoom * MAP_VIEW_GROUND_PROJECTION),
    ).toBeCloseTo(12);
  });
});
