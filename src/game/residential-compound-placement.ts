import { RESIDENTIAL_BOUNDS } from "./residential-compound-bounds";
import { RESIDENTIAL_COMPOUND_OBSTACLES } from "./residential-compound-navigation";
import type { NeighborhoodArea, NeighborhoodObstacle, WorldPoint } from "./neighborhood-model";
import { neighborhoodBuildingFootprint, neighborhoodObstacleFootprint, type GroundRect } from "./neighborhood-geometry";

export type CompoundPlacement = Readonly<{
  center: WorldPoint;
  metresToScene: number;
  /** Half-turn faces the gate north instead of south. */
  halfTurn: boolean;
  /** Gap from the compound boundary to the facing road edge, in scene units. */
  roadGap?: number;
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

/** Shared exit endpoint, beyond the gate and on the facing street edge. */
export function compoundStreetExit(placement: CompoundPlacement): WorldPoint {
  const gap = placement.roadGap ?? 2 * placement.metresToScene;
  return compoundPoint(placement, 0, RESIDENTIAL_BOUNDS.depth / 2 + gap / placement.metresToScene);
}

/** Reserve the pedestrian approach outside the plot, including movement-body clearance. */
export function isCompoundGateAccessClear(area: NeighborhoodArea, bounds: GroundRect, placement: CompoundPlacement): boolean {
  const gate = compoundPoint(placement, 0, RESIDENTIAL_BOUNDS.depth / 2);
  const exit = compoundStreetExit(placement);
  const margin = 20;
  const corridor = {
    left: gate.x - margin,
    top: Math.min(gate.y, exit.y) - margin,
    width: margin * 2,
    height: Math.abs(exit.y - gate.y) + margin * 2,
  };
  if (corridor.left < bounds.left || corridor.top < bounds.top ||
      corridor.left + corridor.width > bounds.left + bounds.width ||
      corridor.top + corridor.height > bounds.top + bounds.height) return false;
  const solids = [
    ...(area.obstacles ?? []).map(neighborhoodObstacleFootprint),
    ...area.objects.filter((object) => object.kind !== "npc" && !object.walkIn).map(neighborhoodBuildingFootprint),
    ...(area.environment ? [neighborhoodObstacleFootprint(area.environment)] : []),
  ];
  return solids.every((rect) => !intersects(corridor, rect));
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

/** Find a clear plot beside a horizontal street, with its gate facing that street.
 * Candidates are ranked by proximity to the existing home interaction point.
 * The road gap and sampling interval are supplied by the layout owner.
 */
export function findCompoundPlot(
  area: NeighborhoodArea,
  bounds: GroundRect,
  anchor: WorldPoint,
  metresToScene: number,
  roadGap: number,
  sampleStep: number,
): CompoundPlacement | null {
  if (![anchor.x, anchor.y, metresToScene, roadGap, sampleStep, bounds.left, bounds.top,
    bounds.width, bounds.height].every(Number.isFinite) ||
    metresToScene <= 0 || roadGap < 0 || sampleStep <= 0 ||
    bounds.width <= 0 || bounds.height <= 0 || bounds.width / sampleStep > 10000) return null;
  const halfW = RESIDENTIAL_BOUNDS.width * metresToScene / 2;
  const halfD = RESIDENTIAL_BOUNDS.depth * metresToScene / 2;
  let best: CompoundPlacement | null = null;
  let bestDistance = Infinity;
  for (const road of area.roads ?? []) {
    if (road.axis !== "horizontal") continue;
    const start = Math.max(bounds.left + halfW, road.start ?? bounds.left);
    const end = Math.min(bounds.left + bounds.width - halfW, road.end ?? bounds.left + bounds.width);
    const samples = new Set<number>();
    if (anchor.x >= start && anchor.x <= end) samples.add(anchor.x);
    for (let x = start; x <= end; x += sampleStep) samples.add(x);
    for (const x of samples) {
      for (const halfTurn of [false, true]) {
        const direction = halfTurn ? 1 : -1;
        const candidate: CompoundPlacement = {
          center: { x, y: road.offset + direction * (road.width / 2 + roadGap + halfD) },
          metresToScene,
          halfTurn,
          roadGap,
        };
        const distance = Math.hypot(x - anchor.x, candidate.center.y - anchor.y);
        if (distance >= bestDistance || !isCompoundPlotClear(area, bounds, candidate) ||
            !isCompoundGateAccessClear(area, bounds, candidate)) continue;
        best = candidate;
        bestDistance = distance;
      }
    }
  }
  return best;
}
