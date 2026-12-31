import { describe, expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import { WORLD_SCALE } from "@/components/3d/world-theme";
import { mapTripProgress, planMapTrip, townGridPoint } from "@/game/map-trip";

const rows = town.grid.rows;
const { columns, rows: rowCount } = town.meta.grid;

/** Inverse of townGridPoint: scene metres back to the grid cell they sit on. */
function gridOf([x, z]: readonly [number, number]): readonly [number, number] {
  const cell = WORLD_SCALE.townCell;
  return [
    Math.round(x / cell + (columns - 1) / 2),
    Math.round(z / cell + (rowCount - 1) / 2),
  ] as const;
}

describe("planMapTrip", () => {
  const from = [5, 2] as const; // Osun High Court
  const to = [14, 10] as const; // Community police

  it("follows the roads: every cell is a road tile and each step moves one cell", () => {
    const route = planMapTrip(from, to);
    expect(route).not.toBeNull();
    const cells = route!.map(gridOf);
    for (const [x, z] of cells) expect(rows[z]?.[x]).toBe("r");
    for (let i = 1; i < cells.length; i++) {
      const [px, pz] = cells[i - 1]!;
      const [x, z] = cells[i]!;
      expect(Math.abs(x - px) + Math.abs(z - pz)).toBe(1);
    }
  });

  it("starts and ends at the road nearest each place", () => {
    const cells = planMapTrip(from, to)!.map(gridOf);
    const start = cells[0]!;
    const end = cells[cells.length - 1]!;
    expect(Math.abs(start[0] - from[0]) + Math.abs(start[1] - from[1])).toBeLessThanOrEqual(3);
    expect(Math.abs(end[0] - to[0]) + Math.abs(end[1] - to[1])).toBeLessThanOrEqual(3);
  });
});

describe("townGridPoint", () => {
  it("centres the town on the origin", () => {
    const [x, z] = townGridPoint((columns - 1) / 2, (rowCount - 1) / 2);
    expect(x).toBeCloseTo(0);
    expect(z).toBeCloseTo(0);
  });
});

describe("mapTripProgress", () => {
  const trip = { startedAt: 1_000, durationMs: 4_000 };

  it("runs from 0 at the start to 1 at the end", () => {
    expect(mapTripProgress(trip, 1_000)).toBe(0);
    expect(mapTripProgress(trip, 3_000)).toBe(0.5);
    expect(mapTripProgress(trip, 5_000)).toBe(1);
  });

  it("clamps before the start and after the end", () => {
    expect(mapTripProgress(trip, 0)).toBe(0);
    expect(mapTripProgress(trip, 99_000)).toBe(1);
  });

  it("is complete at once for a zero-length trip", () => {
    expect(mapTripProgress({ startedAt: 0, durationMs: 0 }, 0)).toBe(1);
  });
});
