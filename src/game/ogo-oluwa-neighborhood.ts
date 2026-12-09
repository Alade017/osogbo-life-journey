import town from "../data/osogbo-town.json";
import { namedDistrictStreets } from "./districts/district-streets-registry";
import type { NeighborhoodArea, NeighborhoodObstacle } from "./neighborhood-model";

/** Authored game layout in the existing neighborhood scene coordinate system.
 * Street placement is a design decision, not a geographic survey.
 */
const district = town.districts.find(({ id }) => id === "ogo-oluwa")!;
const street = namedDistrictStreets("ogo-oluwa").find(({ id }) => id === "baruwa-street")!;
const landmarks = town.landmarks.filter(({ districtId }) => districtId === district.id);

const frontage: Readonly<Record<string, { x: number; y: number; width: number; height: number }>> = {
  "cedar-bank": { x: 780, y: 155, width: 210, height: 150 },
  "osun-mall": { x: 1190, y: 135, width: 360, height: 190 },
  "lantern-club": { x: 790, y: 490, width: 220, height: 160 },
};
const commercial: NeighborhoodObstacle[] = landmarks.flatMap((landmark) => {
  const footprint = frontage[landmark.id];
  return footprint ? [{ id: landmark.id, label: landmark.label, kind: "shop", architectureVariant: landmark.buildingType, ...footprint }] : [];
});

export const OGO_OLUWA_AREA: NeighborhoodArea = {
  slug: district.id,
  name: district.name,
  roads: [
    { id: "ogo-oluwa-main-corridor", axis: "horizontal", offset: 300, width: 100, type: "arterial", start: -180, end: 1590 },
    { id: street.id, axis: "horizontal", offset: 980, width: 72, type: "street", start: -180, end: 1590 },
    { id: "ogo-oluwa-west-link", axis: "vertical", offset: -100, width: 72, type: "street", start: 300, end: 980 },
    { id: "ogo-oluwa-east-link", axis: "vertical", offset: 1510, width: 80, type: "street", start: 300, end: 980 },
    { id: "ogo-oluwa-commerce-link", axis: "vertical", offset: 1020, width: 64, type: "street", start: 30, end: 300 },
  ],
  objects: [
    { id: "home", name: district.name + " homes", kind: "home", walkIn: true, x: 320, y: 640 },
    { id: "market", name: "District shops", kind: "market", walkIn: true, x: 1190, y: 250 },
    { id: "work", name: "District opportunities", kind: "work", walkIn: true, x: 780, y: 250 },
    { id: "npc", name: "Neighbour", kind: "npc", x: 250, y: 365 },
    { id: "npc-2", name: "Shopper", kind: "npc", x: 1150, y: 365 },
    { id: "npc-3", name: "Resident", kind: "npc", x: 900, y: 1035 },
  ],
  obstacles: [
    ...commercial,
    ...[850, 1080, 1310].flatMap((x, i): NeighborhoodObstacle[] => [
      { id: "ogo-residential-" + i, kind: "compound", x, y: 790, width: 185, height: 230 },
      { id: "ogo-frontage-tree-" + i, kind: "tree", x: x - 80, y: 928, width: 20, height: 20 },
    ]),
    ...[190, 470, 660, 950, 1190, 1380].map((x, i): NeighborhoodObstacle => ({
      id: "ogo-street-tree-" + i, kind: "tree", x, y: 390, width: 22, height: 22,
    })),
    { id: "ogo-bench", kind: "bench", x: 660, y: 1035, width: 46, height: 18 },
    { id: "ogo-street-sign", kind: "sign", label: street.name, x: 90, y: 1035, width: 18, height: 12 },
  ],
  paths: [
    ...[850, 1080, 1310].map((x, i) => ({
      id: "ogo-residential-access-" + i, from: { x, y: 905 }, to: { x, y: 944 }, width: 24,
    })),
    { id: "ogo-bank-frontage", from: { x: 780, y: 250 }, to: { x: 780, y: 300 }, width: 18 },
    { id: "ogo-mall-frontage", from: { x: 1190, y: 250 }, to: { x: 1190, y: 300 }, width: 22 },
  ],
  style: {
    ground: 0xc9c7b4, grid: 0xbcbba8, road: 0x555a5b, paving: 0xd9d2bf, marking: 0xf5efdc,
    verticalRoad: { x: -100, width: 72 }, horizontalRoad: { y: 300, height: 100 },
  },
};
