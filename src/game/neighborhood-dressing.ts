import type {
  NeighborhoodArea,
  NeighborhoodObstacle,
  NeighborhoodRoad,
  WorldPoint,
} from "./neighborhood-model.ts";
import {
  NEIGHBORHOOD_METRES_PER_SCENE_UNIT,
  neighborhoodBuildingFootprint,
} from "./neighborhood-geometry.ts";

/** A flat rectangle in neighbourhood units. Centre is (x, y); depth runs along y. */
export type DressingRect = { x: number; y: number; width: number; depth: number };
export type DressingBounds = { left: number; top: number; width: number; height: number };

/** The district's own rectangle (its environment), in street units. */
export function environmentBounds(area: NeighborhoodArea): DressingBounds {
  const env = area.environment;
  if (!env) throw new Error(`${area.slug} has no environment`);
  return {
    left: env.x - env.width / 2,
    top: env.y - env.height / 2,
    width: env.width,
    height: env.height,
  };
}
export type CarSpot = WorldPoint & { rotation: number };
export type TrafficLightSpot = WorldPoint & { rotation: number };

const SIDEWALK_WIDTH = 16;
const CURB_WIDTH = 4;
const SEGMENT_LENGTH = 60;
const LIGHT_SPACING = 260;
const LIGHT_SETBACK = 14;
const CAR_SPACING = 240;
const PEOPLE_SPACING = 260;
const MAX_PEOPLE = 14;
const MAX_CARS = 12;
const MIN_TWO_WAY_CARRIAGEWAY_METRES = 6;
const MIN_TWO_WAY_ROAD_WIDTH = MIN_TWO_WAY_CARRIAGEWAY_METRES / NEIGHBORHOOD_METRES_PER_SCENE_UNIT;
const TRAFFIC_LANE_CENTER_RATIO = 0.25;
const MARKING_SPACING = 64;
const MARKING_LENGTH = 26;

/** Along-road extent of a road, using the area bounds when the road runs to the edge. */
export function roadExtent(road: NeighborhoodRoad, bounds: DressingBounds) {
  const vertical = road.axis === "vertical";
  const min = vertical ? bounds.top : bounds.left;
  const max = vertical ? bounds.top + bounds.height : bounds.left + bounds.width;
  return { start: road.start ?? min, end: road.end ?? max, vertical };
}

type Box = { x: number; y: number; width: number; height: number };

/** Everything street dressing must stay clear of: obstacles, and the main building footprints. */
function occupiedBoxes(area: NeighborhoodArea, includeWalkIn = false): Box[] {
  const obstacles: Box[] = (area.obstacles ?? []).map((o) => ({
    x: o.x,
    y: o.y,
    width: o.width,
    height: o.height,
  }));
  const buildings: Box[] = area.objects
    .filter((o) => o.kind !== "npc" && (includeWalkIn || !o.walkIn))
    .map((o) => {
      const footprint = neighborhoodBuildingFootprint(o);
      return {
        x: footprint.left + footprint.width / 2,
        y: footprint.top + footprint.height / 2,
        width: footprint.width,
        height: footprint.height,
      };
    });
  return [...obstacles, ...buildings];
}

function insideObstacle(x: number, y: number, boxes: readonly Box[], pad: number) {
  return boxes.some(
    (box) =>
      Math.abs(x - box.x) < box.width / 2 + pad && Math.abs(y - box.y) < box.height / 2 + pad,
  );
}

function overlapsObstacle(rect: DressingRect, boxes: readonly Box[], pad = 0) {
  return boxes.some(
    (box) =>
      Math.abs(rect.x - box.x) < (rect.width + box.width) / 2 + pad &&
      Math.abs(rect.y - box.y) < (rect.depth + box.height) / 2 + pad,
  );
}

/** Flush median segments avoid junctions and pedestrian crossings. */
export function roadMedians(area: NeighborhoodArea, bounds: DressingBounds): DressingRect[] {
  const result: DressingRect[] = [];
  const crossings = pedestrianCrossings(area);
  for (const road of area.roads ?? []) {
    const median = road.medianWidth ?? 0;
    if (!(median > 0 && median < road.width / 2)) continue;
    const { start, end, vertical } = roadExtent(road, bounds);
    const min = Math.max(start, vertical ? bounds.top : bounds.left);
    const max = Math.min(end, vertical ? bounds.top + bounds.height : bounds.left + bounds.width);
    const gaps = (area.roads ?? []).filter((other) => other.axis !== road.axis)
      .filter((other) => {
        const span = roadExtent(other, bounds);
        return road.offset >= span.start - road.width / 2 && road.offset <= span.end + road.width / 2;
      }).map((other) => [other.offset - other.width / 2 - road.width / 4, other.offset + other.width / 2 + road.width / 4]);
    for (const crossing of crossings) {
      const across = vertical ? crossing.x : crossing.y;
      const halfAcross = (vertical ? crossing.width : crossing.depth) / 2;
      if (Math.abs(across - road.offset) > halfAcross + median / 2) continue;
      const along = vertical ? crossing.y : crossing.x;
      const half = (vertical ? crossing.depth : crossing.width) / 2;
      gaps.push([along - half - 8, along + half + 8]);
    }
    let cursor = min;
    const append = (finish: number) => {
      if (finish <= cursor) return;
      const center = (cursor + finish) / 2;
      const length = finish - cursor;
      result.push(vertical
        ? { x: road.offset, y: center, width: median, depth: length }
        : { x: center, y: road.offset, width: length, depth: median });
    };
    for (const gap of gaps.sort((a, b) => a[0]! - b[0]!)) {
      const from = gap[0]!, to = gap[1]!;
      if (to <= cursor || from >= max) continue;
      append(Math.min(from, max));
      cursor = Math.max(cursor, to);
    }
    append(max);
  }
  return result;
}

/** Centre-line dashes along every street and arterial. */
export function roadMarkings(area: NeighborhoodArea, bounds: DressingBounds): DressingRect[] {
  const rects: DressingRect[] = [];
  const boxes = occupiedBoxes(area);
  const crossings = pedestrianCrossings(area);
  const crossingBoxes: Box[] = crossings.map(({ x, y, width, depth }) => ({
    x,
    y,
    width,
    height: depth,
  }));
  for (const road of area.roads ?? []) {
    if (road.type === "lane") continue;
    const { start, end, vertical } = roadExtent(road, bounds);
    for (let along = start + MARKING_SPACING / 2; along < end; along += MARKING_SPACING) {
      const median = road.medianWidth ?? 0;
      const offsets = median > 0 && median < road.width / 2
        ? [-(road.width + median) / 4, (road.width + median) / 4] : [0];
      for (const offset of offsets) {
      const x = vertical ? road.offset + offset : along;
      const y = vertical ? along : road.offset + offset;
      const width = vertical ? 4 : MARKING_LENGTH;
      const depth = vertical ? MARKING_LENGTH : 4;
      const marking = { x, y, width, depth };
      if (
        insideObstacle(x, y, boxes, Math.max(width, depth) / 2 + 2) ||
        overlapsObstacle(marking, crossingBoxes, 0)
      )
        continue;
      rects.push(marking);
      }
    }
  }
  return rects;
}

/** Sidewalks and kerbs on both sides of each road, skipping stretches that would sit inside a building. */
export function sidewalksAndCurbs(
  area: NeighborhoodArea,
  bounds: DressingBounds,
): { sidewalks: DressingRect[]; curbs: DressingRect[] } {
  const sidewalks: DressingRect[] = [];
  const curbs: DressingRect[] = [];
  const boxes = occupiedBoxes(area, true);
  const crossings = pedestrianCrossings(area);
  for (const road of area.roads ?? []) {
    const { start, end, vertical } = roadExtent(road, bounds);
    const offsetAcross = road.width / 2 + SIDEWALK_WIDTH / 2;
    for (const side of [-1, 1]) {
      const across = road.offset + side * offsetAcross;
      for (let along = start; along < end; along += SEGMENT_LENGTH) {
        const segmentEnd = Math.min(end, along + SEGMENT_LENGTH);
        const crossingBlocked = crossings
          .filter((crossing) =>
            vertical
              ? Math.abs(crossing.x - across) < (crossing.width + SIDEWALK_WIDTH) / 2 &&
                crossing.y + crossing.depth / 2 > along &&
                crossing.y - crossing.depth / 2 < segmentEnd
              : Math.abs(crossing.y - across) < (crossing.depth + SIDEWALK_WIDTH) / 2 &&
                crossing.x + crossing.width / 2 > along &&
                crossing.x - crossing.width / 2 < segmentEnd,
          )
          .map((crossing) =>
            vertical
              ? ([crossing.y - crossing.depth / 2, crossing.y + crossing.depth / 2] as const)
              : ([crossing.x - crossing.width / 2, crossing.x + crossing.width / 2] as const),
          );
        // Keep driveway cutouts from current main while splitting sidewalks at crossings.
        const drivewayBlocked = (area.zoneLayout?.drivewayCutouts ?? [])
          .filter((cutout) => cutout.roadId === road.id && cutout.side === side)
          .filter((cutout) => cutout.end > along && cutout.start < segmentEnd)
          .map((cutout) => [cutout.start, cutout.end] as const);
        const blocked = [...crossingBlocked, ...drivewayBlocked].sort((a, b) => a[0] - b[0]);

        // Subtract only the crossing span; don't remove an entire 60-unit sidewalk section.
        const clearSegments: [number, number][] = [];
        let cursor = along;
        for (const [blockedStart, blockedEnd] of blocked) {
          const clippedStart = Math.max(along, blockedStart);
          const clippedEnd = Math.min(segmentEnd, blockedEnd);
          if (clippedStart > cursor) clearSegments.push([cursor, clippedStart]);
          cursor = Math.max(cursor, clippedEnd);
          if (cursor >= segmentEnd) break;
        }
        if (cursor < segmentEnd) clearSegments.push([cursor, segmentEnd]);

        for (const [pieceStart, pieceEnd] of clearSegments) {
          const span = pieceEnd - pieceStart;
          if (span < 4) continue;
          const mid = (pieceStart + pieceEnd) / 2;
          const x = vertical ? across : mid;
          const y = vertical ? mid : across;
          const sidewalk: DressingRect = {
            x,
            y,
            width: vertical ? SIDEWALK_WIDTH : span,
            depth: vertical ? span : SIDEWALK_WIDTH,
          };
          if (overlapsObstacle(sidewalk, boxes, 10)) continue;
          sidewalks.push(sidewalk);

          const kerb = side * (road.width / 2 + CURB_WIDTH / 2);
          curbs.push({
            x: vertical ? road.offset + kerb : mid,
            y: vertical ? mid : road.offset + kerb,
            width: vertical ? CURB_WIDTH : span,
            depth: vertical ? span : CURB_WIDTH,
          });
        }
      }
    }
  }
  return { sidewalks, curbs };
}

/** Zebra-style crossing blocks on the approach to every street junction. */
export function pedestrianCrossings(area: NeighborhoodArea): DressingRect[] {
  const roads = area.roads ?? [];
  const verticals = roads.filter((road) => road.axis === "vertical");
  const horizontals = roads.filter((road) => road.axis === "horizontal");
  const rects: DressingRect[] = [];
  const boxes = occupiedBoxes(area);
  const seen = new Set<string>();
  const withinRoadSpan = (road: NeighborhoodRoad, center: number, halfLength: number) =>
    (road.start === undefined || center - halfLength >= road.start) &&
    (road.end === undefined || center + halfLength <= road.end);
  const addCrossing = (key: string, rect: DressingRect) => {
    const overlapsObstacle = boxes.some(
      (box) =>
        Math.abs(rect.x - box.x) < (rect.width + box.width) / 2 + 2 &&
        Math.abs(rect.y - box.y) < (rect.depth + box.height) / 2 + 2,
    );
    if (seen.has(key) || overlapsObstacle) return;
    seen.add(key);
    rects.push(rect);
  };

  for (const vertical of verticals)
    for (const horizontal of horizontals) {
      const verticalStart = vertical.start;
      const verticalEnd = vertical.end;
      const horizontalStart = horizontal.start;
      const horizontalEnd = horizontal.end;
      if (
        (verticalStart !== undefined && horizontal.offset < verticalStart) ||
        (verticalEnd !== undefined && horizontal.offset > verticalEnd) ||
        (horizontalStart !== undefined && vertical.offset < horizontalStart) ||
        (horizontalEnd !== undefined && vertical.offset > horizontalEnd)
      )
        continue;

      const verticalApproach = horizontal.width / 2 + 14;
      for (const y of [
        horizontal.offset - verticalApproach,
        horizontal.offset + verticalApproach,
      ]) {
        // Extend across both kerbs and footpaths so the crossing actually connects them.
        const width = vertical.width + 2 * (SIDEWALK_WIDTH + CURB_WIDTH);
        const depth = 14;
        if (
          !withinRoadSpan(vertical, y, depth / 2) ||
          !withinRoadSpan(horizontal, vertical.offset, width / 2)
        )
          continue;
        addCrossing(`vertical:${vertical.id}:${horizontal.id}:${y}`, {
          x: vertical.offset,
          y,
          width,
          depth,
        });
      }

      const horizontalApproach = vertical.width / 2 + 14;
      for (const x of [
        vertical.offset - horizontalApproach,
        vertical.offset + horizontalApproach,
      ]) {
        const width = 14;
        const depth = horizontal.width + 2 * (SIDEWALK_WIDTH + CURB_WIDTH);
        if (
          !withinRoadSpan(vertical, horizontal.offset, depth / 2) ||
          !withinRoadSpan(horizontal, x, width / 2)
        )
          continue;
        addCrossing(`horizontal:${vertical.id}:${horizontal.id}:${x}`, {
          x,
          y: horizontal.offset,
          width,
          depth,
        });
      }
    }
  return rects;
}

/** Split each crossing envelope into evenly spaced zebra stripes for rendering. */
export function pedestrianCrossingStripes(crossings: readonly DressingRect[]): DressingRect[] {
  const stripeCount = 4;
  return crossings.flatMap((crossing) => {
    const spansX = crossing.width >= crossing.depth;
    const travelSpan = spansX ? crossing.depth : crossing.width;
    const spacing = travelSpan / (stripeCount + 1);
    const thickness = Math.min(3, spacing * 0.55);
    return Array.from({ length: stripeCount }, (_, index) => {
      const offset = -travelSpan / 2 + spacing * (index + 1);
      return spansX
        ? {
            x: crossing.x,
            y: crossing.y + offset,
            width: crossing.width,
            depth: thickness,
          }
        : {
            x: crossing.x + offset,
            y: crossing.y,
            width: thickness,
            depth: crossing.depth,
          };
    });
  });
}

/** Signals at declared arterial junctions, positioned clear of road edges and existing props. */
export function trafficLightSpots(area: NeighborhoodArea): TrafficLightSpot[] {
  const verticals = (area.roads ?? []).filter(
    (road) => road.axis === "vertical" && road.type !== "lane",
  );
  const horizontals = (area.roads ?? []).filter(
    (road) => road.axis === "horizontal" && road.type !== "lane",
  );
  const boxes = occupiedBoxes(area);
  const spots: TrafficLightSpot[] = [];
  const seen = new Set<string>();
  for (const vertical of verticals)
    for (const horizontal of horizontals) {
      if (vertical.type !== "arterial" && horizontal.type !== "arterial") continue;
      const verticalStart = vertical.start;
      const verticalEnd = vertical.end;
      const horizontalStart = horizontal.start;
      const horizontalEnd = horizontal.end;
      if (
        (verticalStart !== undefined && horizontal.offset < verticalStart) ||
        (verticalEnd !== undefined && horizontal.offset > verticalEnd) ||
        (horizontalStart !== undefined && vertical.offset < horizontalStart) ||
        (horizontalEnd !== undefined && vertical.offset > horizontalEnd)
      )
        continue;
      // Put signal poles beyond the footpath edge, not on the zebra crossings.
      const setbackX = vertical.width / 2 + SIDEWALK_WIDTH + CURB_WIDTH + 12;
      const setbackY = horizontal.width / 2 + SIDEWALK_WIDTH + CURB_WIDTH + 12;
      for (const sideX of [-1, 1])
        for (const sideY of [-1, 1]) {
          const x = vertical.offset + sideX * setbackX;
          const y = horizontal.offset + sideY * setbackY;
          const key = `${x}:${y}`;
          const withinVertical =
            (vertical.start === undefined || y >= vertical.start) &&
            (vertical.end === undefined || y <= vertical.end);
          const withinHorizontal =
            (horizontal.start === undefined || x >= horizontal.start) &&
            (horizontal.end === undefined || x <= horizontal.end);
          if (
            seen.has(key) ||
            !withinVertical ||
            !withinHorizontal ||
            insideObstacle(x, y, boxes, 8)
          )
            continue;
          seen.add(key);
          spots.push({
            x,
            y,
            // The signal faces inward toward the approaching junction.
            rotation: Math.atan2(-sideX, -sideY),
          });
        }
    }
  return spots;
}

/** Street lights set back from the kerb along every street, away from existing lamp posts. */
export function streetLightSpots(area: NeighborhoodArea, bounds: DressingBounds): WorldPoint[] {
  const lamps = (area.obstacles ?? []).filter((o) => o.kind === "streetlight");
  const boxes = occupiedBoxes(area);
  const crossingBoxes: Box[] = pedestrianCrossings(area).map(({ x, y, width, depth }) => ({
    x,
    y,
    width,
    height: depth,
  }));
  const spots: WorldPoint[] = [];
  for (const road of area.roads ?? []) {
    const { start, end, vertical } = roadExtent(road, bounds);
    const across = road.width / 2 + LIGHT_SETBACK;
    // One side of each street, alternating along it, so lamps do not crowd the view.
    let side = 1;
    for (let along = start + LIGHT_SPACING / 2; along < end; along += LIGHT_SPACING) {
      side = -side;
      {
        const x = vertical ? road.offset + side * across : along;
        const y = vertical ? along : road.offset + side * across;
        if (lamps.some((lamp) => Math.hypot(lamp.x - x, lamp.y - y) < 40)) continue;
        if (insideObstacle(x, y, boxes, 6) || insideObstacle(x, y, crossingBoxes, 6)) continue;
        spots.push({ x, y });
      }
    }
  }
  return spots;
}

/** Cars in the lanes of arterials and streets, alternating direction by lane. */
/** A car on a lane: where it is along the road, and which way it drives. */
export type TrafficCar = {
  vertical: boolean;
  /** Fixed street coordinate across the road (x on vertical roads, y on horizontal ones). */
  across: number;
  /** Position along the road, in street units. */
  along: number;
  /** Lane limits along the road; a car that leaves one end re-enters at the other. */
  min: number;
  max: number;
  /** +1 drives towards larger coordinates, -1 towards smaller. */
  direction: 1 | -1;
};

/** Cars in the lanes of arterials and streets, alternating direction by lane. */
export function trafficCars(area: NeighborhoodArea, bounds: DressingBounds): TrafficCar[] {
  const byRoad: TrafficCar[][] = [];
  const boxes = occupiedBoxes(area);
  const crossingBoxes: Box[] = pedestrianCrossings(area).map(({ x, y, width, depth }) => ({
    x,
    y,
    width,
    height: depth,
  }));
  for (const [roadIndex, road] of (area.roads ?? []).entries()) {
    if (road.type === "lane") continue;
    const { start, end, vertical } = roadExtent(road, bounds);
    const roadCars: TrafficCar[] = [];
    // A narrow street gets one vehicle lane; wider carriageways can safely carry two.
    // Two-lane separation is only enabled once the road can maintain vehicle-width clearance.
    const lanes = road.width >= MIN_TWO_WAY_ROAD_WIDTH ? ([-1, 1] as const) : ([0] as const);
    for (let along = start + CAR_SPACING / 2; along < end; along += CAR_SPACING)
      for (const lane of lanes) {
        const across = road.offset + lane * road.width * TRAFFIC_LANE_CENTER_RATIO;
        const x = vertical ? across : along;
        const y = vertical ? along : across;
        // Keep parked traffic props out of zebra crossings and their approach space.
        if (insideObstacle(x, y, boxes, 28) || insideObstacle(x, y, crossingBoxes, 24)) continue;
        roadCars.push({
          vertical,
          across,
          along,
          min: start,
          max: end,
          // Single-lane roads are one-way to prevent opposing cars meeting head-on.
          direction: lane === 0 ? (roadIndex % 2 === 0 ? 1 : -1) : lane === -1 ? 1 : -1,
        });
      }
    if (roadCars.length) byRoad.push(roadCars);
  }

  // Interleave roads so the visual vehicle cap does not hide every road after the first.
  const cars: TrafficCar[] = [];
  for (let index = 0; cars.length < MAX_CARS; index += 1) {
    let added = false;
    for (const roadCars of byRoad) {
      const car = roadCars[index];
      if (!car) continue;
      cars.push(car);
      added = true;
      if (cars.length === MAX_CARS) break;
    }
    if (!added) break;
  }
  return cars;
}

/** Street position of a car. */
export function trafficCarPoint(car: TrafficCar): WorldPoint {
  return car.vertical ? { x: car.across, y: car.along } : { x: car.along, y: car.across };
}

/** Heading of a car, in the same rotation convention as the car models. */
export function trafficCarRotation(car: TrafficCar): number {
  if (car.vertical) return car.direction === 1 ? -Math.PI / 2 : Math.PI / 2;
  return car.direction === 1 ? 0 : Math.PI;
}

/** Drives a car along its lane; a car that reaches a lane end re-enters at the other end. */
export function advanceTrafficCar(car: TrafficCar, distance: number): TrafficCar {
  const length = car.max - car.min;
  if (length <= 0) return car;
  const travelled = car.along + car.direction * distance - car.min;
  const wrapped = ((travelled % length) + length) % length;
  return { ...car, along: car.min + wrapped };
}

/** Static car spots on the lanes, for scenes that do not animate traffic. */
export function carSpots(area: NeighborhoodArea, bounds: DressingBounds): CarSpot[] {
  return trafficCars(area, bounds).map((car) => ({
    ...trafficCarPoint(car),
    rotation: trafficCarRotation(car),
  }));
}

/** Pedestrians on the sidewalks, alternating sides, spaced along each street. */
export function pedestrianSpots(area: NeighborhoodArea, bounds: DressingBounds): WorldPoint[] {
  const byRoad: WorldPoint[][] = [];
  const boxes = occupiedBoxes(area);
  const crossingBoxes: Box[] = pedestrianCrossings(area).map(({ x, y, width, depth }) => ({
    x,
    y,
    width,
    height: depth,
  }));
  for (const road of area.roads ?? []) {
    const { start, end, vertical } = roadExtent(road, bounds);
    const across = road.width / 2 + SIDEWALK_WIDTH / 2;
    const roadSpots: WorldPoint[] = [];
    let side = 1;
    for (let along = start + PEOPLE_SPACING / 2; along < end; along += PEOPLE_SPACING) {
      side = -side;
      const x = vertical ? road.offset + side * across : along;
      const y = vertical ? along : road.offset + side * across;
      // Keep pedestrian actors on the footpath, not in the crossing stripe area.
      if (insideObstacle(x, y, boxes, 12) || insideObstacle(x, y, crossingBoxes, 8)) continue;
      roadSpots.push({ x, y });
    }
    if (roadSpots.length) byRoad.push(roadSpots);
  }

  // Give each street a chance to contribute before the scene's pedestrian cap is reached.
  const spots: WorldPoint[] = [];
  for (let index = 0; spots.length < MAX_PEOPLE; index += 1) {
    let added = false;
    for (const roadSpots of byRoad) {
      const spot = roadSpots[index];
      if (!spot) continue;
      spots.push(spot);
      added = true;
      if (spots.length === MAX_PEOPLE) break;
    }
    if (!added) break;
  }
  return spots;
}

/** Derive a stable tree silhouette from the footprint supplied by neighborhood data. */
export function treeVisualProfile(obstacle: Pick<NeighborhoodObstacle, "width" | "height">) {
  return {
    height: Math.min(1.25, Math.max(0.75, obstacle.height / 48)),
    canopyScale: Math.min(1.3, Math.max(0.75, obstacle.width / 48)),
  };
}

/** Vendors stand at the market stalls the area declares. */
export function vendorSpots(area: NeighborhoodArea): WorldPoint[] {
  return [...(area.marketStalls ?? [])];
}

/** Utility runs follow one roadside verge, with gaps at obstructed spans. */
export function utilityRuns(area: NeighborhoodArea, bounds: DressingBounds): WorldPoint[][] {
  const runs: WorldPoint[][] = [];
  const boxes = occupiedBoxes(area, true);
  const spacing = 320;
  const setback = 30;
  for (const road of area.roads ?? []) {
    if (road.type === "lane") continue;
    const { start, end, vertical } = roadExtent(road, bounds);
    const min = Math.max(start, vertical ? bounds.top : bounds.left);
    const max = Math.min(end, vertical ? bounds.top + bounds.height : bounds.left + bounds.width);
    const across = road.offset + road.width / 2 + setback;
    let run: WorldPoint[] = [];
    const flush = () => { if (run.length) runs.push(run); run = []; };
    for (let along = min + spacing / 2; along < max; along += spacing) {
      const x = vertical ? across : along;
      const y = vertical ? along : across;
      const onOtherRoad = (area.roads ?? []).some((other) => {
        if (other === road) return false;
        const span = roadExtent(other, bounds);
        const cross = span.vertical ? x : y;
        const axis = span.vertical ? y : x;
        return Math.abs(cross - other.offset) < other.width / 2 + 20 &&
          axis >= span.start - 20 && axis <= span.end + 20;
      });
      if (x < bounds.left || x > bounds.left + bounds.width ||
          y < bounds.top || y > bounds.top + bounds.height ||
          onOtherRoad || insideObstacle(x, y, boxes, 12)) { flush(); continue; }
      const previous = run[run.length - 1];
      if (previous) {
        // Check the entire axis-aligned wire corridor, including clearance on both sides.
        const span: DressingRect = {
          x: (previous.x + x) / 2,
          y: (previous.y + y) / 2,
          width: Math.abs(x - previous.x) + 24,
          depth: Math.abs(y - previous.y) + 24,
        };
        const crossesRoad = (area.roads ?? []).some((other) => {
          if (other === road) return false;
          const extent = roadExtent(other, bounds);
          const rect: DressingRect = extent.vertical
            ? { x: other.offset, y: (extent.start + extent.end) / 2, width: other.width, depth: extent.end - extent.start }
            : { x: (extent.start + extent.end) / 2, y: other.offset, width: extent.end - extent.start, depth: other.width };
          return Math.abs(span.x - rect.x) < (span.width + rect.width) / 2 &&
            Math.abs(span.y - rect.y) < (span.depth + rect.depth) / 2;
        });
        if (crossesRoad || overlapsObstacle(span, boxes)) flush();
      }
      run.push({ x, y });
    }
    flush();
  }
  return runs;
}
