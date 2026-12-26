import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";
import {
  canWalkInDepot,
  compoundObstacles,
  type DepotArea,
  type DepotStops,
} from "./wholesale-depot";

export const ELECTRONICS_DEPOT_SLUG = "oja-oba-electronics-depot";
export const ELECTRONICS_DEPOT_NAME = "Oja-Oba Electronics Depot";
export const ELECTRONICS_DEPOT_TAGLINE = "Appliances and solar equipment in bulk";
export const electronicsDepot = {
  racks: [-10, -6.5, -3].flatMap((x) =>
    [-8.7, -14.0].map((z) => ({ x, z, width: 1.6, depth: 3.95 })),
  ),
  counter: { x: -6.25, z: -2.6, width: 4.1, depth: 1.12 },
  checkDesks: [3.55, 8.2].map((x) => ({ x, z: -3.6, width: 2.75, depth: 1.25 })),
  staging: [-13.5, -6.15, -15.85].map((z, index) => ({
    x: index === 0 ? 5.4 : 10.5,
    z,
    width: 2.1,
    depth: 1.4,
  })),
  forklifts: [{ x: 9.5, z: -12.1, width: 1.45, depth: 2.2 }],
  truckBays: [-14, -5],
};

export const electronicsDepotStops = {
  compound: [
    {
      id: "gate",
      label: "Gatehouse",
      point: [0, 11],
      detail: "Trade visitors enter through the marked walkway.",
    },
    {
      id: "loading",
      label: "Covered loading dock",
      point: [16.5, -9.5],
      detail: "Follow the marked pedestrian lane to the dispatch shutter.",
    },
  ],
  showroom: [
    {
      id: "orders",
      label: "Trade counter",
      point: [-6, -1.25],
      detail: "Browse the supplier’s appliance and solar stock.",
    },
    {
      id: "racks",
      label: "Pallet racks",
      point: [-8.25, -11.5],
      detail: "Appliances, solar equipment and packaged stock are stored on industrial racks.",
    },
    {
      id: "checks",
      label: "Checking desks",
      point: [4, -2],
      detail: "Check labels and packing slips before moving orders to dispatch.",
    },
    {
      id: "staging",
      label: "Bulk staging",
      point: [6, -10],
      detail: "Pallets wait here for collection under the loading canopy.",
    },
  ],
} satisfies DepotStops;

const interiorObstacles = [
  ...electronicsDepot.racks,
  electronicsDepot.counter,
  ...electronicsDepot.checkDesks,
  ...electronicsDepot.staging,
  ...electronicsDepot.forklifts,
];

export function canWalkAtElectronicsDepot(area: DepotArea, point: WalkPoint) {
  return canWalkInDepot(area, point, area === "compound" ? compoundObstacles : interiorObstacles);
}

export function electronicsDepotRoute(area: DepotArea, from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (p) => canWalkAtElectronicsDepot(area, p));
}
