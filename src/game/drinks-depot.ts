import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";
import {
  canWalkInDepot,
  compoundObstacles,
  type DepotArea,
  type DepotFixture,
  type DepotStops,
} from "./wholesale-depot";

export const DRINKS_DEPOT_SLUG = "oja-oba-drinks-depot";

export const drinksDepot = {
  counter: { x: -4, z: -3.1, width: 4.25, depth: 1.25 },
  racks: [-10.75, -7, -3.25].flatMap((x) =>
    [-8.1, -13.2].map((z) => ({ x, z, width: 1.32, depth: 3.96 })),
  ),
  displayStacks: [-10, -6.5, 5, 9].map((x) => ({ x, z: -1.3, width: 2.5, depth: 0.92 })),
  stockStacks: [
    { x: 3.2, z: -5.35, width: 2.6, depth: 2.17 },
    { x: 7.5, z: -5.35, width: 2.6, depth: 2.17 },
    { x: 11.3, z: -2.45, width: 1.9, depth: 2.4 },
    { x: 10.75, z: -16.25, width: 2.35, depth: 1.65 },
  ],
  coldRoom: {
    west: { x: 0, z: -14.7, width: 0.16, depth: 6.6 },
    east: { x: 6.9, z: -14.7, width: 0.16, depth: 6.6 },
    front: [
      { x: 1.02, z: -11.4, width: 2.04, depth: 0.16 },
      { x: 5.62, z: -11.4, width: 2.56, depth: 0.16 },
    ],
    cabinets: [1.3, 3.45, 5.6].map((x) => ({ x, z: -17.22, width: 1.77, depth: 0.95 })),
  },
  partition: { x: 9.95, z: -12.5, width: 6.1, depth: 0.22 },
  forklift: { x: 9.65, z: -14.35, width: 2.12, depth: 1.35 },
};

const { coldRoom } = drinksDepot;
const interiorFixtures: DepotFixture[] = [
  drinksDepot.counter,
  ...drinksDepot.racks,
  ...drinksDepot.displayStacks,
  ...drinksDepot.stockStacks,
  coldRoom.west,
  coldRoom.east,
  ...coldRoom.front,
  ...coldRoom.cabinets,
  drinksDepot.partition,
  drinksDepot.forklift,
];

export const drinksDepotStops = {
  compound: [
    { id: "gate", label: "Gatehouse", point: [0, 11], detail: "Trader and customer entrance." },
    {
      id: "loading",
      label: "Loading bay",
      point: [16.5, -9.5],
      detail: "Follow the marked pedestrian lane to the dispatch shutter.",
    },
  ],
  showroom: [
    {
      id: "orders",
      label: "Wholesale counter",
      point: [-4, -1.5],
      detail: "Browse the depot’s current bulk stock for your stall.",
    },
    {
      id: "racks",
      label: "Crate aisles",
      point: [-5, -10.5],
      detail: "Bottled drinks and shelf-stable stock are sorted by crate.",
    },
    {
      id: "cold-room",
      label: "Cold room",
      point: [3.25, -15.45],
      detail: "Chilled drinks are kept in the glass-fronted refrigerators.",
    },
    {
      id: "dispatch",
      label: "Dispatch staging",
      point: [11, -10.5],
      detail: "Bulk orders are staged here before transfer to the covered dock.",
    },
  ],
} satisfies DepotStops;

export function canWalkAtDrinksDepot(area: DepotArea, point: WalkPoint) {
  return canWalkInDepot(area, point, area === "compound" ? compoundObstacles : interiorFixtures);
}

export function drinksDepotRoute(area: DepotArea, from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (point) => canWalkAtDrinksDepot(area, point));
}
