import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export type CinemaArea = "forecourt" | "lobby" | "auditorium";
export type CinemaDoor = "entrance" | "screening";
export const CINEMA = {
  spawn: [0, 10.5] as WalkPoint,
  front: 6,
  divider: -2,
  back: -17,
  width: 16,
};
export const cinemaDoors = {
  entrance: {
    outside: "forecourt",
    inside: "lobby",
    approaches: [
      [0, 7],
      [0, 5],
    ],
  },
  screening: {
    outside: "lobby",
    inside: "auditorium",
    approaches: [
      [0, -1],
      [0, -3],
    ],
  },
} as const satisfies Record<
  CinemaDoor,
  { outside: CinemaArea; inside: CinemaArea; approaches: readonly [WalkPoint, WalkPoint] }
>;

export const cinemaStations = {
  forecourt: [
    { label: "Now showing board", x: -4.7, z: 8, width: 1.9, depth: 0.45, approach: [-4.5, 9.5] },
  ],
  lobby: [
    { label: "Box office", x: -5.2, z: 0.8, width: 3.4, depth: 1.2, approach: [-5, 2] },
    { label: "Concessions", x: 5, z: 0.55, width: 4, depth: 1.4, approach: [5, 2] },
    { label: "Lobby seating", x: -4.7, z: 4.45, width: 3.6, depth: 0.9, approach: [-4.5, 3.5] },
  ],
} as const;
export type CinemaStation = (typeof cinemaStations)[keyof typeof cinemaStations][number];

export const cinemaRows = [
  { label: "Row A", z: -13, height: 0.2 },
  { label: "Row B", z: -10.5, height: 0.4 },
  { label: "Row C", z: -8, height: 0.6 },
  { label: "Row D", z: -5.5, height: 0.8 },
] as const;
export type CinemaRow = (typeof cinemaRows)[number];
export const seatX = 1.45;
export const seatApproach = (row: CinemaRow): WalkPoint => [seatX, row.z - 1];

// From the screen toward the rear, then down the short entry stair to the lobby.
export const cinemaTiers = [
  { min: -17, max: -14.4, height: 0 },
  ...cinemaRows.map((row) => ({ min: row.z - 1.4, max: row.z + 1.1, height: row.height })),
  { min: -4.4, max: -4, height: 0.6 },
  { min: -4, max: -3.6, height: 0.4 },
  { min: -3.6, max: -3.2, height: 0.2 },
  { min: -3.2, max: -2, height: 0 },
];
export function cinemaWorldPoint([x, z]: WalkPoint, area: CinemaArea): [number, number, number] {
  const height =
    area === "auditorium"
      ? (cinemaTiers.find((tier) => z >= tier.min && z < tier.max)?.height ?? 0)
      : 0;
  return [x, height + 0.025, z];
}

export function cinemaRoute(from: WalkPoint, to: WalkPoint, area: CinemaArea) {
  return findGridWalkPath(from, to, ([x, z]) => {
    if (area === "auditorium") {
      if (Math.abs(x) > 7.5 || z < -15.5 || z > -2.5) return false;
      const acrossSeatBank = Math.abs(x) > 0.88 && Math.abs(x) < 6.37;
      return !acrossSeatBank || cinemaRows.every((row) => Math.abs(z - row.z) > 0.57);
    }
    if (Math.abs(x) > 7.5 || (area === "lobby" ? z < -1.5 || z > 5.5 : z < 6.5 || z > 11.5))
      return false;
    return cinemaStations[area].every(
      (station) =>
        Math.abs(x - station.x) > station.width / 2 + 0.27 ||
        Math.abs(z - station.z) > station.depth / 2 + 0.27,
    );
  });
}
