import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const EAST_TRANSIT_TERMINAL_SLUG = "east-transit-terminal";
export type TerminalArea = "forecourt" | "hall";

export const terminal = {
  doorZ: -5,
  hallBack: -17,
  hallWidth: 24,
  spawn: [0, 11.5],
  outsideDoor: [0, -4],
  insideDoor: [0, -6],
} as const;

export const terminalBays = [-8, -3, 3, 8].map((x, index) => ({
  x,
  z: 5,
  width: 2.25,
  depth: 5.7,
  id: `bay-${index + 1}`,
  label: `Bay ${index + 1}`,
  approach: [x, 1] as WalkPoint,
  color: index % 2 ? "#a57244" : "#38735e",
}));

export const terminalShelterPosts = [-10.5, -5.5, 0, 5.5, 10.5].flatMap((x) =>
  [2.6, 7.6].map((z) => ({ x, z, width: 0.28, depth: 0.28 })),
);

export const terminalPlanters = [
  { x: -13, z: 2, width: 2.1, depth: 7.2 },
  { x: 13, z: -2, width: 2.1, depth: 4 },
  { x: 9.5, z: 11.5, width: 5, depth: 1.8 },
] as const;

export const terminalBenches = [-8, -5, 4, 7].flatMap((x) =>
  [-11, -8.5].map((z) => ({ x, z, width: 2.3, depth: 0.8 })),
);

export const terminalQueuePosts = [-11.65, -10.25].flatMap((x) =>
  [-8, -6.75].map((z) => ({ x, z, width: 0.1, depth: 0.1 })),
);

export const terminalStations = {
  ticketing: { id: "ticketing", label: "Ticketing desk", approach: [-6.5, -13] },
  waiting: { id: "waiting", label: "Waiting lounge", approach: [3, -10] },
  dispatch: { id: "dispatch", label: "Dispatch window", approach: [7.5, -13] },
  porter: { id: "porter", label: "Luggage pickup", approach: [-11.5, 10] },
} as const;

export const terminalStops = {
  forecourt: [...terminalBays, terminalStations.porter],
  hall: [terminalStations.ticketing, terminalStations.waiting, terminalStations.dispatch],
} as const;
export type TerminalStop = (typeof terminalStops)[TerminalArea][number];

const forecourtObstacles = [
  ...terminalBays,
  ...terminalShelterPosts,
  ...terminalPlanters,
  { x: -13.4, z: 10, width: 0.95, depth: 0.85 },
];
const hallObstacles = [
  ...terminalBenches,
  ...terminalQueuePosts,
  { x: -6.5, z: -15.35, width: 7.4, depth: 2.2 },
  { x: 7.5, z: -15.55, width: 7.06, depth: 2.85 },
  { x: -10.8, z: -9.7, width: 0.72, depth: 4 },
];

export function canWalkInTerminal(area: TerminalArea, [x, z]: WalkPoint) {
  const inside = area === "hall";
  if (
    inside ? Math.abs(x) > 11.3 || z < -16.55 || z > -5.35 : Math.abs(x) > 14 || z < -4.65 || z > 13
  ) {
    return false;
  }
  const clearance = 0.25;
  return (inside ? hallObstacles : forecourtObstacles).every(
    (obstacle) =>
      Math.abs(x - obstacle.x) > obstacle.width / 2 + clearance ||
      Math.abs(z - obstacle.z) > obstacle.depth / 2 + clearance,
  );
}

export function terminalRoute(area: TerminalArea, from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (point) => canWalkInTerminal(area, point));
}
