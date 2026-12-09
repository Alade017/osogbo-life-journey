import town from "../data/osogbo-town.json";
import { namedDistrictStreets } from "./districts/district-streets-registry";
import { eleganceTechHub } from "./elegance-tech-hub";
import { NEIGHBORHOOD_METRES_PER_SCENE_UNIT } from "./neighborhood-geometry";
import { RESIDENTIAL_BOUNDS } from "./residential-compound-bounds";
import type { NeighborhoodArea, NeighborhoodObstacle, NeighborhoodPath, NeighborhoodRoad } from "./neighborhood-model";

/** Game-scale interpretation of the approved district blueprint, not surveyed coordinates.
 * The isometric camera presents the main east-west axis diagonally on screen.
 */
const district = town.districts.find(({ id }) => id === "ogo-oluwa")!;
const baruwa = namedDistrictStreets("ogo-oluwa").find(({ id }) => id === "baruwa-street")!;
const landmarks = town.landmarks.filter(({ districtId }) => districtId === district.id);
const mainY = 300;
const mainWidth = 160;
const residentialStreetY = [1100, 1580, 2060];
const crossStreetX = [-180, 720, 1570, 2420];
const laneWidth = 72;
const frontageGap = 48;
const homeWidth = RESIDENTIAL_BOUNDS.width / NEIGHBORHOOD_METRES_PER_SCENE_UNIT;
const homeDepth = RESIDENTIAL_BOUNDS.depth / NEIGHBORHOOD_METRES_PER_SCENE_UNIT;
const homeCenter = { x: 265, y: residentialStreetY[0]! - laneWidth / 2 - 2 / NEIGHBORHOOD_METRES_PER_SCENE_UNIT - homeDepth / 2 };

const roads: NeighborhoodRoad[] = [
  { id: "gbongan-osogbo-road", axis: "horizontal", offset: mainY, width: mainWidth, medianWidth: mainWidth * 0.14, type: "arterial" },
  ...residentialStreetY.map((offset, i): NeighborhoodRoad => ({
    id: i === 0 ? baruwa.id : "ogo-residential-road-" + i,
    axis: "horizontal", offset, width: laneWidth, type: "street", start: crossStreetX[0]!, end: crossStreetX[crossStreetX.length - 1]!,
  })),
  ...crossStreetX.map((offset, i): NeighborhoodRoad => ({
    id: "ogo-cross-street-" + i, axis: "vertical", offset, width: laneWidth, type: "street", start: mainY, end: residentialStreetY[residentialStreetY.length - 1]!,
  })),
  { id: "ogo-commercial-link", axis: "vertical", offset: 720, width: laneWidth, type: "street", end: mainY },
  { id: "ogo-institutional-link", axis: "vertical", offset: 1570, width: laneWidth, type: "street", end: mainY },
];

const frontage: Readonly<Record<string, { x: number; y: number; width: number; height: number }>> = {
  "cedar-bank": { x: 130, y: 95, width: 200, height: 150 },
  "osun-mall": { x: 1150, y: 75, width: 360, height: 190 },
  "lantern-club": { x: 490, y: 95, width: 220, height: 150 },
};
const commercial: NeighborhoodObstacle[] = landmarks.flatMap((landmark) => {
  const footprint = frontage[landmark.id];
  return footprint ? [{ id: landmark.id, label: landmark.label, kind: "shop", architectureVariant: landmark.buildingType, ...footprint }] : [];
});
commercial.push({
  id: eleganceTechHub.slug, label: eleganceTechHub.name, kind: "shop",
  architectureVariant: "services", x: 940, y: -155, width: 240, height: 190,
});
const institutions: NeighborhoodObstacle[] = [
  { id: "ogo-institutional-court", label: "High Court / ministry compound", kind: "shop", architectureVariant: "civic", x: 1810, y: 50, width: 280, height: 220 },
  { id: "ogo-institutional-annex", label: "Secretariat annex offices", kind: "shop", architectureVariant: "civic", x: 2170, y: 65, width: 300, height: 190 },
  { id: "ogo-institutional-school", label: "Institutional buildings", kind: "shop", architectureVariant: "school", x: 1960, y: -260, width: 380, height: 200 },
];

// Residential plots are generated inside authored street blocks, leaving the personal
// compound reservation empty. Layout data never creates ownership or new travel destinations.
const residential: NeighborhoodObstacle[] = [];
const access: NeighborhoodPath[] = [];
for (let row = 0; row < residentialStreetY.length; row++) {
  const streetY = residentialStreetY[row]!;
  const northEdge = row === 0 ? mainY + mainWidth / 2 : residentialStreetY[row - 1]! + laneWidth / 2;
  const southEdge = streetY - laneWidth / 2;
  const depth = Math.min(230, southEdge - northEdge - frontageGap * 2);
  for (let block = 0; block < crossStreetX.length - 1; block++) {
    const left = crossStreetX[block]! + laneWidth / 2 + frontageGap;
    const right = crossStreetX[block + 1]! - laneWidth / 2 - frontageGap;
    const count = Math.floor((right - left) / 210);
    const pitch = (right - left) / count;
    for (let lot = 0; lot < count; lot++) {
      const x = left + (lot + 0.5) * pitch;
      const y = southEdge - frontageGap - depth / 2;
      const width = pitch - 22;
      if (Math.abs(x - homeCenter.x) < (width + homeWidth) / 2 + frontageGap &&
          Math.abs(y - homeCenter.y) < (depth + homeDepth) / 2 + frontageGap) continue;
      const id = "ogo-residential-" + row + "-" + block + "-" + lot;
      residential.push({ id, kind: "compound", x, y, width, height: depth });
      access.push({ id: id + "-access", from: { x, y: y + depth / 2 }, to: { x, y: southEdge }, width: 24 });
    }
  }
}
const transit: NeighborhoodObstacle[] = [0, 1, 2].map((i) => ({
  id: "ogo-transit-bay-" + i, kind: "sign", label: "Commuter transit bay",
  x: 1650 + i * 210, y: mainY + mainWidth / 2 + 30, width: 18, height: 12,
}));

export const OGO_OLUWA_AREA: NeighborhoodArea = {
  slug: district.id,
  name: district.name,
  roads,
  objects: [
    { id: "home", name: district.name + " homes", kind: "home", walkIn: true, ...homeCenter },
    { id: "market", name: "District shops", kind: "market", walkIn: true, x: 1150, y: 195 },
    { id: "work", name: "District opportunities", kind: "work", walkIn: true, x: 130, y: 195 },
    { id: "npc", name: "Neighbour", kind: "npc", x: 265, y: 425 },
    { id: "npc-2", name: "Shopper", kind: "npc", x: 1150, y: 425 },
    { id: "npc-3", name: "Resident", kind: "npc", x: 900, y: 1155 },
  ],
  obstacles: [
    ...commercial, ...institutions, ...residential, ...transit,
    ...[100, 490, 950, 1190, 1450, 2340].map((x, i): NeighborhoodObstacle => ({
      id: "ogo-street-tree-" + i, kind: "tree", x, y: 425, width: 22, height: 22,
    })).filter((tree) => Math.abs(tree.x - homeCenter.x) > homeWidth / 2 + 20),
    { id: "ogo-street-sign", kind: "sign", label: baruwa.name, x: 610, y: 1155, width: 18, height: 12 },
  ],
  paths: [
    ...access,
    { id: "ogo-bank-frontage", from: { x: 130, y: 195 }, to: { x: 130, y: 220 }, width: 18 },
    { id: "ogo-mall-frontage", from: { x: 1150, y: 195 }, to: { x: 1150, y: 220 }, width: 22 },
  ],
  style: {
    ground: 0xc9c7b4, grid: 0xbcbba8, road: 0x555a5b, paving: 0xd9d2bf, marking: 0xf5efdc,
    verticalRoad: { x: crossStreetX[0]!, width: laneWidth }, horizontalRoad: { y: mainY, height: mainWidth },
  },
};
