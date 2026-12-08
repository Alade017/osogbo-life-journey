import { RESIDENTIAL_BOUNDS } from "./residential-compound-bounds";
import { RESIDENTIAL_COMPOUND_OBSTACLES } from "./residential-compound-navigation";
import type { NeighborhoodArea, NeighborhoodObstacle, WorldPoint } from "./neighborhood-model";
import { neighborhoodBuildingFootprint, neighborhoodObstacleFootprint, type GroundRect } from "./neighborhood-geometry";

export type CompoundPlacement = Readonly<{
  center: WorldPoint;
  metresToScene: number;
  /** Half-turn faces the gate north instead of south. */
  halfTurn: boolean;
}>;

function intersects(a: GroundRect, b: GroundRect): boolean {
  return a.left < b.left + b.width && a.left + a.width > b.left &&
    a.top < b.top + b.height && a.top + a.height > b.top;
}

export function compoundPoint(placement: CompoundPlacement, x: number, z: number): WorldPoint {
  const sign = placement.halfTurn ? -1 : 1;
  return {
    x: placement.center.x + sign * x * placement.metresToScene,
    y: placement.center.y + sign * z * placement.metresToScene,
  };
}

export function compoundPlot(placement: CompoundPlacement): GroundRect {
  const width = RESIDENTIAL_BOUNDS.width * placement.metresToScene;
  const height = RESIDENTIAL_BOUNDS.depth * placement.metresToScene;
  return { left: placement.center.x - width / 2, top: placement.center.y - height / 2, width, height };
}

/** Reject plots that collide with existing geometry; baked assets are reserved in full. */
export function isCompoundPlotClear(area: NeighborhoodArea, bounds: GroundRect, placement: CompoundPlacement): boolean {
  if (![placement.center.x, placement.center.y, placement.metresToScene, bounds.left, bounds.top,
    bounds.width, bounds.height].every(Number.isFinite) || placement.metresToScene <= 0 ||
    bounds.width <= 0 || bounds.height <= 0) return false;
  const plot = compoundPlot(placement);
  if (plot.left < bounds.left || plot.top < bounds.top ||
      plot.left + plot.width > bounds.left + bounds.width ||
      plot.top + plot.height > bounds.top + bounds.height) return false;
  const reserved = [
    ...(area.obstacles ?? []).map(neighborhoodObstacleFootprint),
    ...area.objects.filter((object) => object.kind !== "npc" && !object.walkIn).map(neighborhoodBuildingFootprint),
    ...(area.environment ? [neighborhoodObstacleFootprint(area.environment)] : []),
    ...(area.roads ?? []).map((road): GroundRect => {
      const vertical = road.axis === "vertical";
      const start = road.start ?? (vertical ? bounds.top : bounds.left);
      const end = road.end ?? (vertical ? bounds.top + bounds.height : bounds.left + bounds.width);
      return vertical
        ? { left: road.offset - road.width / 2, top: start, width: road.width, height: end - start }
        : { left: start, top: road.offset - road.width / 2, width: end - start, height: road.width };
    }),
  ];
  return reserved.every((rect) => !intersects(plot, rect));
}

/** Convert the same local collision footprints used by courtyard navigation into scene units. */
export function compoundSceneObstacles(placement: CompoundPlacement): NeighborhoodObstacle[] {
  return RESIDENTIAL_COMPOUND_OBSTACLES.map((obstacle, index) => ({
    id: `residential-compound-solid-${index}`,
    kind: "wall",
    visualManaged: true,
    ...compoundPoint(placement, obstacle.x, obstacle.z),
    width: obstacle.width * placement.metresToScene,
    height: obstacle.depth * placement.metresToScene,
  }));
}
