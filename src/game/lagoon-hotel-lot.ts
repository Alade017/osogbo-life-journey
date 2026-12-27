import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const hotelFloors = [0, 1, 2, 3] as const;
export type HotelFloor = (typeof hotelFloors)[number];
export type HotelArea = "forecourt" | HotelFloor;
export type HotelPoint = [number, number, number];

export const HOTEL = {
  rise: 3.55,
  front: 6,
  width: 19,
  depth: 13.6,
  spawn: [0, 11] as WalkPoint,
  porch: [0, 7] as WalkPoint,
  lobby: [0, 5] as WalkPoint,
  stairs: [7.5, 0] as WalkPoint,
  liftApproach: [6.5, 1.5] as WalkPoint,
  liftCabin: [6.5, 3.5] as WalkPoint,
};
export const floorName = (floor: HotelFloor) => floor === 0 ? "Ground floor" : floor === 1 ? "Guest rooms" : floor === 2 ? "Executive suites" : "Guest rooms & gym";
export const floorY = (area: HotelArea) => (area === "forecourt" ? 0 : area * HOTEL.rise);
export const hotelPoint = ([x, z]: WalkPoint, area: HotelArea): HotelPoint => [
  x,
  floorY(area) + 0.025,
  z,
];

export const hotelFlights = [
  { x: 7.5, from: -0.6, to: -4.5, offset: 0 },
  { x: 4.5, from: -4.5, to: -0.6, offset: HOTEL.rise / 2 },
] as const;

export function stairPath(from: HotelFloor, to: HotelFloor): HotelPoint[] {
  const lowerFloor = from < to ? from : to;
  const upperFloor = from < to ? to : from;
  const base = hotelPoint(HOTEL.stairs, lowerFloor)[1];
  const top = hotelPoint(upperStairApproach, upperFloor)[1];
  const [lower, upper] = hotelFlights;
  const path: HotelPoint[] = [
    [7.5, base, 0],
    [lower.x, base, lower.from],
    [lower.x, base + upper.offset, lower.to],
    [upper.x, base + upper.offset, upper.from],
    [upper.x, top, upper.to],
    [upper.x, top, 0],
  ];
  return to > from ? path : path.reverse();
}
export const upperStairApproach: WalkPoint = [4.5, 0];

export const hotelLobby = [
  {
    id: "reception",
    label: "Reception",
    x: -4.55,
    z: -3.9,
    width: 5.3,
    depth: 1.2,
    approach: [-4.5, -2.5],
  },
  {
    id: "waiting",
    label: "Waiting room",
    x: -6.4,
    z: 3.25,
    width: 3.4,
    depth: 2.2,
    approach: [-6, 1.5],
  },
  { id: "lounge", label: "Lobby lounge", x: -2.0, z: 0.2, width: 2.5, depth: 1.5, approach: [-2, 1.5] },
  { id: "restaurant", label: "All-day dining restaurant", x: 1.0, z: -3.9, width: 3.0, depth: 2.0, approach: [1, -2.5] },
  { id: "bar", label: "Executive bar & lounge", x: -2.8, z: 3.1, width: 2.8, depth: 1.5, approach: [-2.8, 1.7] },
  { id: "banquet", label: "Conference & banquet hall", x: 2.5, z: 2.5, width: 5.8, depth: 4.0, approach: [2.5, 0.1] },
] as const;
export const hotelLeisure = [
  { id: "gym", label: "Fitness gym & wellness centre", x: 10.6, z: -5.0, width: 7.2, depth: 4.2, approach: [8.7, -5.0] as WalkPoint },
  { id: "spa", label: "Spa & massage treatment rooms", x: 10.6, z: -6.0, width: 6.0, depth: 2.25, approach: [8.7, -6.0] as WalkPoint },
  { id: "game", label: "Game room & recreation lounge", x: 10.6, z: -8.5, width: 6.0, depth: 2.25, approach: [8.7, -8.5] as WalkPoint },
] as const;
export type HotelStation = (typeof hotelLobby)[number] | (typeof hotelLeisure)[number];

// Four rooms on each side of the central corridor. The positive-side bank is
// mirrored in the scene so both banks open onto the shared corridor.
export const hotelRooms = [-7.8, -4.8, -1.8, 1.2].flatMap((x, index) =>
  ([-1, 1] as const).map((side) => ({
    x,
    index: index + (side === 1 ? 4 : 0),
    side,
    door: [x, side * 1.45] as WalkPoint,
    approach: [x, side * 2.5] as WalkPoint,
  })),
);
export type HotelRoom = (typeof hotelRooms)[number];
export const hotelRoomsForFloor = (floor: HotelFloor) =>
  floor === 3 ? hotelRooms.filter((room) => room.side === -1) : hotelRooms;
export const roomNumber = (floor: HotelFloor, index: number) => floor * 100 + index + 1;
export const hotelParking = [-10, -6, -2, 2, 6, 10].flatMap((z) =>
  ([-16.2, 17.2] as const).map((x) => ({
    x,
    z,
    width: 3.25,
    depth: 1.9,
  })),
);
export const hotelLandscaping = [
  { x: -6.8, z: 9.5, width: 2.3, depth: 3 },
  { x: 6.8, z: 9.5, width: 2.3, depth: 3 },
] as const;
export const waitingPartitions = [-8.32, -4.48].map((x) => ({
  x,
  z: 3.28,
  width: 0.14,
  depth: 2.5,
}));
const lobbyObstacles = [...hotelLobby, ...waitingPartitions];
const forecourtObstacles = [
  ...hotelLandscaping,
  ...hotelParking,
  { x: -12.2, z: 1.6, width: 3.1, depth: 2.8 },
  ...[-3.35, 3.35].map((x) => ({ x, z: 8.75, width: 0.34, depth: 0.34 })),
];
const cabin = { x: 6.5, z: 3.75, width: 2.35, depth: 2.5 };

function clearBox(
  x: number,
  z: number,
  item: { x: number; z: number; width: number; depth: number },
) {
  return (
    Math.abs(x - item.x) > item.width / 2 + 0.26 || Math.abs(z - item.z) > item.depth / 2 + 0.26
  );
}

export function hotelRoute(from: WalkPoint, to: WalkPoint, area: HotelArea) {
  return findGridWalkPath(from, to, ([x, z]) => {
    if (
      area === "forecourt"
        ? Math.abs(x) > 19.8 || z < -14.8 || z > 17.8
        : area === 3
          ? x < -9 || x > 14.5 || z < -10 || z > 5.5
          : Math.abs(x) > 9 || Math.abs(z) > 5.5
    ) return false;
    if (area === "forecourt") return forecourtObstacles.every((item) => clearBox(x, z, item));
    if (area === 3 && x >= 8.6 && z <= -1.1) return true;
    if (!clearBox(x, z, cabin)) return false;
    // Keep the lift lobby and the cross-corridor between the room bank and stair core walkable.
    if ((x >= 3.45 && z > 1.1) || (x > 2.71 && x < 3.45 && Math.abs(z) <= 2.5)) return true;
    if (x >= 3.45 && x <= 8.6 && z >= -5 && z <= -0.25) return false;
    if (area === 0) return lobbyObstacles.every((item) => clearBox(x, z, item));
    if (Math.abs(z) > 1.1) {
      const side = z < 0 ? -1 : 1;
      const room = hotelRooms.find((item) => item.side === side && Math.abs(x - item.x) < 1.65);
      if (!room) return false;
      if (Math.abs(z) < 1.8 && Math.abs(x - room.x) > 0.57) return false;
      if (!clearBox(x, z, {
        x: room.x - 0.39 * 0.9,
        z: room.side * 4.45,
        width: 1.47 * 0.9,
        depth: 1.93,
      })) return false;
      if (!clearBox(x, z, {
        x: room.x + 0.97 * 0.9,
        z: room.side * 4.45,
        width: 0.7 * 0.9,
        depth: 1.7,
      })) return false;
    }
    return true;
  });
}
