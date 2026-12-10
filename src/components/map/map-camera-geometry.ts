export const MAP_VIEW_ELEVATION = 1.55;
export const MAP_VIEW_GROUND_PROJECTION = MAP_VIEW_ELEVATION / Math.hypot(MAP_VIEW_ELEVATION, 1);

export function mapCameraFrame(
  width: number,
  depth: number,
  viewportWidth: number,
  viewportHeight: number,
) {
  const aspect = Math.max(0.3, viewportWidth / Math.max(1, viewportHeight));
  const projectedDepth = depth * MAP_VIEW_GROUND_PROJECTION;
  // Fit the complete city footprint in both axes. Portrait screens need a taller
  // frustum; clamping the aspect ratio here cropped most of the city on phones.
  const height = Math.max(projectedDepth, width / aspect) * 1.08;
  const horizontal = height * aspect;
  const minZoom = 1;
  return {
    left: -horizontal / 2,
    right: horizontal / 2,
    top: height / 2,
    bottom: -height / 2,
    minZoom,
    maxZoom: minZoom * 4,
  };
}

export function mapCameraPanLimits(
  width: number,
  depth: number,
  camera: { left: number; right: number; top: number; bottom: number; zoom: number },
) {
  const halfWidth = (camera.right - camera.left) / (2 * camera.zoom);
  const halfDepth = (camera.top - camera.bottom) / (2 * camera.zoom * MAP_VIEW_GROUND_PROJECTION);
  return { x: Math.max(0, width / 2 - halfWidth), z: Math.max(0, depth / 2 - halfDepth) };
}
