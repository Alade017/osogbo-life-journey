import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";
import {
  canWalkInDepot,
  compoundObstacles,
  wholesaleDepot,
  type DepotArea,
  type DepotStops,
} from "./wholesale-depot";

export const HARDWARE_DEPOT_SLUG = "town-market-hardware-depot";
export const HARDWARE_DEPOT_LOCATION = "town-market";
export const HARDWARE_DEPOT_NAME = "Osun Household & Hardware Depot";

export const hardwareDepot = {
  checkout: { x: -8.6, z: -2.3, width: 4.8, depth: 1.3 },
  aisles: [
    { label: "Cookware", x: -9.8, z: -8.6, width: 1.4, depth: 7.3 },
    { label: "Household goods", x: -5.25, z: -8.6, width: 1.4, depth: 7.3 },
    { label: "Tools & fasteners", x: 2.1, z: -8.6, width: 1.4, depth: 7.3 },
    { label: "Paint & electrical", x: 6.5, z: -8.6, width: 1.4, depth: 7.3 },
  ],
  materials: [
    { x: 9, z: -15.8, width: 4.4, depth: 1.65, pipe: false },
    { x: 9, z: -13.4, width: 4.4, depth: 1.65, pipe: true },
  ],
  yard: [
    { x: 15, z: -16.5, width: 3.2, depth: 1.45, pipe: false },
    { x: 15, z: -12, width: 3.2, depth: 1.45, pipe: true },
    { x: 15, z: -7.1, width: 3.2, depth: 1.45, pipe: false },
    { x: 15, z: -2.8, width: 3.2, depth: 1.45, pipe: true },
  ],
  partitions: [
    { x: -8.8, z: -13.9, width: 8.3, depth: 0.2 },
    { x: -4.6, z: -16.7, width: 0.2, depth: 2.6 },
    { x: -9.2, z: -16, width: 0.2, depth: 4 },
    { x: 8.8, z: -12.3, width: 8.4, depth: 0.2 },
    { x: 4.6, z: -16.2, width: 0.2, depth: 3.6 },
  ],
  serviceDoors: [
    { x: -4.6, z: -14.65, width: 0.18, depth: 1.5 },
    { x: 4.6, z: -13.45, width: 0.18, depth: 1.7 },
  ],
};

export const hardwareDepotStops = {
  compound: [
    {
      id: "parking",
      label: "Customer forecourt",
      point: [0, 6],
      detail: "The marked walkway leads directly to the showroom doors.",
    },
    {
      id: "yard",
      label: "Covered materials yard",
      point: [17.4, -9.5],
      detail: "Collect timber and PVC bundles beside the loading shutter.",
    },
  ],
  showroom: [
    {
      id: "orders",
      label: "Checkout and trade orders",
      point: [-8.6, -3.8],
      detail: "Browse household and hardware stock at the trade counter.",
    },
    {
      id: "household",
      label: "Household showroom",
      point: [-7.5, -8.6],
      detail: "Browse cookware, storage and household supplies.",
    },
    {
      id: "tools",
      label: "Hardware aisles",
      point: [4.3, -8.6],
      detail: "Find paint, electrical fittings, tools and fasteners in the marked aisles.",
    },
    {
      id: "materials",
      label: "Lumber and plumbing bay",
      point: [6, -13.5],
      detail: "Long stock is staged near the covered pickup yard.",
    },
  ],
} satisfies DepotStops;

const showroomObstacles = [
  hardwareDepot.checkout,
  ...hardwareDepot.aisles,
  ...hardwareDepot.materials,
  ...hardwareDepot.partitions,
];
const yardObstacles = [
  ...compoundObstacles.filter((fixture) => !wholesaleDepot.trucks.includes(fixture)),
  ...hardwareDepot.yard,
];

export function hardwareDepotRoute(area: DepotArea, from: WalkPoint, to: WalkPoint) {
  return findGridWalkPath(from, to, (point) =>
    canWalkInDepot(area, point, area === "compound" ? yardObstacles : showroomObstacles),
  );
}
