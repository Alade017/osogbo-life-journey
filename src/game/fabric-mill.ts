import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

export const FABRIC_MILL_SLUG = "oja-oba-fabric-mill";

import {
  canWalkInDepot,
  compoundObstacles,
  wholesaleDepot,
  type DepotArea,
  type DepotFixture,
  type DepotStops,
} from "./wholesale-depot";

export const fabricMill = {
  ...wholesaleDepot,
  counter: { x: 0, z: -5, width: 4.8, depth: 1.05 },
  racks: [-10, -6.5, -3].flatMap((x) =>
    [-9, -14.1].map((z) => ({ x, z, width: 1.25, depth: 3.65 })),
  ),
  wallRacks: [-9, -4.1, 1.1, 6.4, 10.7].map((x) => ({
    x,
    z: -17,
    width: 3.6,
    depth: 0.85,
  })),
  worktables: [
    { x: 6.5, z: -5, width: 4.3, depth: 1.65 },
    { x: 7.5, z: -13, width: 4.6, depth: 1.65 },
  ],
  cartons: { x: 11.25, z: -13, width: 1.55, depth: 2.4 },
  frontDisplays: [-10, -5.7, 5.7, 10].map((x) => ({
    x,
    z: -1.25,
    width: 2.5,
    depth: 0.68,
  })),
};

export const fabricMillStops = {
  compound: [
    { id: "gate", label: "Gatehouse", point: [0, 11], detail: "Trader and customer entrance." },
    {
      id: "loading",
      label: "Loading bay",
      point: [16.5, -9.5],
      detail: "Covered bulk dispatch, with a marked walking lane to the packing floor.",
    },
  ],
  showroom: [
    {
      id: "orders",
      label: "Trade counter",
      point: [0, -3.5],
      detail: "Ask about the mill’s current bulk stock.",
    },
    {
      id: "adire",
      label: "Adire racks",
      point: [-8.5, -11.5],
      detail: "Indigo Adire bolts on the west racks.",
    },
    {
      id: "ankara",
      label: "Ankara racks",
      point: [-1, -11.5],
      detail: "Printed Ankara bolts along the main aisle.",
    },
    {
      id: "folding",
      label: "Cutting and folding",
      point: [6.5, -7],
      detail: "Cloth is measured and folded here before bundling.",
    },
    {
      id: "packing",
      label: "Packing station",
      point: [8, -11],
      detail:
        "Bundles go through the dispatch door. Tailoring orders are intended for Hair Salon & Tailor.",
    },
  ],
} satisfies DepotStops;

const obstacles: Record<DepotArea, DepotFixture[]> = {
  compound: compoundObstacles,
  showroom: [
    fabricMill.counter,
    ...fabricMill.racks,
    ...fabricMill.wallRacks,
    ...fabricMill.worktables,
    fabricMill.cartons,
    ...fabricMill.frontDisplays,
  ],
};

export function canWalkAtFabricMill(area: DepotArea, point: WalkPoint) {
  return canWalkInDepot(area, point, obstacles[area]);
}

export function fabricMillRoute(area: DepotArea, from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (point) => canWalkAtFabricMill(area, point));
}
