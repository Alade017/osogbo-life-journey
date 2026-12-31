import town from "@/data/osogbo-town.json";
import { WORLD_SCALE } from "@/components/3d/world-theme";
import type { TravelMode } from "@/lib/transport-service";
import { findTownRoute, type RouteCell } from "./town-route";
import type { TripPoint } from "./transport-trip";

/** One animated trip across the city map, in scene metres along the town's roads. */
export type MapTripLeg = {
  mode: TravelMode;
  route: readonly TripPoint[];
  startedAt: number;
  durationMs: number;
  gender: string;
  appearance: Record<string, unknown>;
};

/** Grid cell to scene metres, matching the town map's own placement of cells. */
export function townGridPoint(x: number, z: number): TripPoint {
  const { columns, rows } = town.meta.grid;
  const cell = WORLD_SCALE.townCell;
  return [(x - (columns - 1) / 2) * cell, (z - (rows - 1) / 2) * cell];
}

/** Road route between two grid cells, or null when no road joins them. Walking uses roads too. */
export function planMapTrip(from: RouteCell, to: RouteCell): TripPoint[] | null {
  const route = findTownRoute(town.grid.rows, from, to);
  if (!route || route.cells.length < 2) return null;
  return route.cells.map(([x, z]) => townGridPoint(x, z));
}

/** Share of the trip completed at `now`, clamped to 0 to 1. */
export function mapTripProgress(trip: Pick<MapTripLeg, "startedAt" | "durationMs">, now: number) {
  if (trip.durationMs <= 0) return 1;
  return Math.min(1, Math.max(0, (now - trip.startedAt) / trip.durationMs));
}
