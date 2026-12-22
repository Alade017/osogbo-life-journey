import town from "@/data/osogbo-town.json";
import { isPlayableLocationRecord } from "./playable-district";
import type { RouteCell } from "./town-route";
import { neighborhoodAreaForSlug } from "./neighborhood-model";
import { UNIOSUN_CAMPUS_POPULATION_PLACE } from "./npc-population-campus";
import {
  TOWN_TILE_SIZE,
  townAnchorForSlug,
  townSpotFor,
} from "./town-neighborhood";

type RoadPlace = {
  id: string;
  locationSlug: string | null;
  districtId: string;
  grid?: { x: number; z: number } | null;
  category: string;
  neighborhoodAnchor?: boolean;
};

type TownGrid = {
  rows: readonly string[];
  plotCells: readonly (readonly [number, number])[];
  treeCells: readonly (readonly [number, number])[];
  buildings: readonly { placeId: string; x: number; z: number }[];
};
const grid = (town as unknown as { grid: TownGrid }).grid;
const CENTRE = { x: 320, y: 300 };
const WINDOW = { left: 4, right: 3, up: 3, down: 3 } as const;
const HAND_BUILT_SLUGS = new Set(["fuel-and-go", "oja-oba", "oke-fia", "city-centre"]);

export type VerifiedTownNeighborhoodApproach = Readonly<{
  approachPoint: Readonly<{ x: number; y: number }>;
  approachCell: RouteCell;
  exteriorRoadCell: RouteCell;
  pedestrianRoute: readonly RouteCell[];
}>;

export type PopulationRoadAccess = Readonly<{
  landmarkId: string;
  locationSlug: string;
  districtId: string;
  roadCells: readonly RouteCell[];
  /** A road-to-neighborhood approach is not proof of a venue/interior entrance. */
  entranceVerified: false;
  neighborhoodApproachVerified: boolean;
  neighborhoodApproach: VerifiedTownNeighborhoodApproach | null;
}>;

const key = ([x, z]: RouteCell) => `${x}:${z}`;
const sameCell = (a: RouteCell, b: RouteCell) => a[0] === b[0] && a[1] === b[1];
const inWindow = ([x, z]: RouteCell, anchor: { x: number; z: number }) =>
  x >= anchor.x - WINDOW.left &&
  x <= anchor.x + WINDOW.right &&
  z >= anchor.z - WINDOW.up &&
  z <= anchor.z + WINDOW.down;

function neighborhoodPoint(cell: RouteCell, anchor: { x: number; z: number }) {
  return {
    x: CENTRE.x + (cell[0] - anchor.x) * TOWN_TILE_SIZE,
    y: CENTRE.y + (cell[1] - anchor.z) * TOWN_TILE_SIZE,
  };
}

function isBlockedNeighborhoodCell(
  cell: RouteCell,
  anchor: { x: number; z: number },
  obstacles: NonNullable<ReturnType<typeof neighborhoodAreaForSlug>["obstacles"]>,
) {
  const point = neighborhoodPoint(cell, anchor);
  return obstacles.some(
    (obstacle) =>
      Math.abs(point.x - obstacle.x) < (obstacle.width ?? 0) / 2 + 18 &&
      Math.abs(point.y - obstacle.y) < (obstacle.height ?? 0) / 2 + 18,
  );
}

/** BFS over the exact 8×7 town-scene window. No nearest-road snapping or diagonal shortcuts. */
export function findTownPedestrianRoute(args: {
  rows: readonly string[];
  start: RouteCell;
  end: RouteCell;
  anchor: { x: number; z: number };
  blocked?: (cell: RouteCell) => boolean;
}): readonly RouteCell[] | null {
  const { rows, start, end, anchor, blocked = () => false } = args;
  const walkable = (cell: RouteCell) => {
    const [x, z] = cell;
    const tile = rows[z]?.[x];
    return (
      inWindow(cell, anchor) &&
      (tile === "r" || tile === "g") &&
      !blocked(cell)
    );
  };
  if (!walkable(start) || !walkable(end)) return null;
  const queue: RouteCell[] = [start];
  const previous = new Map<string, RouteCell | null>([[key(start), null]]);
  const directions: readonly RouteCell[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const current = queue[cursor]!;
    if (sameCell(current, end)) {
      const path: RouteCell[] = [];
      let at: RouteCell | null = current;
      while (at) {
        path.push(at);
        at = previous.get(key(at)) ?? null;
      }
      return path.reverse();
    }
    for (const [dx, dz] of directions) {
      const next: RouteCell = [current[0] + dx, current[1] + dz];
      const nextKey = key(next);
      if (previous.has(nextKey) || !walkable(next)) continue;
      previous.set(nextKey, current);
      queue.push(next);
    }
  }
  return null;
}

function verifiedTownNeighborhoodApproach(
  slug: string,
  landmarkId: string,
  roadCells: readonly RouteCell[],
): VerifiedTownNeighborhoodApproach | null {
  if (HAND_BUILT_SLUGS.has(slug)) return null;
  const anchorLandmark = townAnchorForSlug(slug);
  const anchor = anchorLandmark?.grid;
  const landmark = (town as unknown as { landmarks: readonly RoadPlace[] }).landmarks.find(
    (item) => item.id === landmarkId && item.locationSlug === slug,
  );
  if (!anchor || !landmark?.grid || !roadCells.length) return null;

  const spot = townSpotFor(slug, landmarkId);
  // townSpotFor falls back to CENTRE when no adjacent neighborhood side is available.
  if (spot.accessPoint.x === CENTRE.x && spot.accessPoint.y === CENTRE.y) return null;
  const entryX = (spot.accessPoint.x - CENTRE.x) / TOWN_TILE_SIZE + anchor.x;
  const entryZ = (spot.accessPoint.y - CENTRE.y) / TOWN_TILE_SIZE + anchor.z;
  if (!Number.isInteger(entryX) || !Number.isInteger(entryZ)) return null;
  const entryCell: RouteCell = [entryX, entryZ];
  if (!inWindow(entryCell, anchor)) return null;

  // Match the final area returned to the renderer, including district feature and house blocks.
  const area = neighborhoodAreaForSlug(slug);
  const obstacles = area.obstacles ?? [];
  const routeFor = (roadCell: RouteCell) =>
    findTownPedestrianRoute({
      rows: grid.rows,
      start: roadCell,
      end: entryCell,
      anchor,
      blocked: (cell) => isBlockedNeighborhoodCell(cell, anchor, obstacles),
    });
  const candidates = roadCells
    .filter((cell) => grid.rows[cell[1]]?.[cell[0]] === "r" && inWindow(cell, anchor))
    .map((cell) => ({ cell, route: routeFor(cell) }))
    .filter((candidate): candidate is { cell: RouteCell; route: readonly RouteCell[] } =>
      candidate.route !== null,
    )
    .sort((a, b) => a.route.length - b.route.length);
  const selected = candidates[0];
  if (!selected) return null;

  return {
    approachPoint: spot.accessPoint,
    approachCell: entryCell,
    exteriorRoadCell: selected.cell,
    pedestrianRoute: selected.route,
  };
}

/** Discover road frontage and verify only the road-to-neighborhood approach, never an interior entrance. */
export function populationRoadAccess(
  locations: readonly unknown[],
): readonly PopulationRoadAccess[] {
  const active = new Set(
    locations.filter(isPlayableLocationRecord).map((location) => location.slug),
  );
  const rows = grid.rows;
  const places: readonly RoadPlace[] = [
    ...(town as unknown as { landmarks: readonly RoadPlace[] }).landmarks,
    UNIOSUN_CAMPUS_POPULATION_PLACE,
  ];
  return places.flatMap((landmark) => {
    if (
      !landmark.locationSlug ||
      !active.has(landmark.locationSlug) ||
      !landmark.grid ||
      landmark.category === "junction" ||
      landmark.neighborhoodAnchor === false
    )
      return [];
    const { x, z } = landmark.grid;
    const building = grid.buildings.find((item) => item.placeId === landmark.id);
    const cells: RouteCell[] = [];
    const add = (cx: number, cz: number) => {
      if (
        rows[cz]?.[cx] === "r" &&
        !cells.some((cell) => cell[0] === cx && cell[1] === cz)
      )
        cells.push([cx, cz]);
    };
    if (building) {
      for (let offset = 0; offset < 2; offset += 1) {
        add(building.x + offset, building.z - 1);
        add(building.x + offset, building.z + 2);
        add(building.x - 1, building.z + offset);
        add(building.x + 2, building.z + offset);
      }
    } else {
      add(x - 1, z);
      add(x + 1, z);
      add(x, z - 1);
      add(x, z + 1);
    }
    const neighborhoodApproach = verifiedTownNeighborhoodApproach(
      landmark.locationSlug,
      landmark.id,
      cells,
    );
    return [{
      landmarkId: landmark.id,
      locationSlug: landmark.locationSlug,
      districtId: landmark.districtId,
      roadCells: cells,
      entranceVerified: false as const,
      neighborhoodApproachVerified: neighborhoodApproach !== null,
      neighborhoodApproach,
    }];
  });
}
