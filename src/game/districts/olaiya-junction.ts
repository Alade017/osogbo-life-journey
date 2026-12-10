import {
  fillLots,
  fillSpares,
  fillYards,
  scatterTrees,
  type DistrictLayout,
  type DistrictPlace,
  type DistrictRoad,
} from "./district-layout.ts";

// Olaiya Junction is laid out from the supplied District 1 architectural blueprint.
// Local coordinates use +x east and +z south; the central junction remains the district anchor.
const SIZE_M = 400;

const roads: readonly DistrictRoad[] = [
  {
    id: "gbongan-osogbo-road",
    name: "Gbongan–Osogbo Road",
    axis: "horizontal",
    offsetM: -8,
    angleRad: 0.42,
    widthM: 18,
    kind: "arterial",
  },
  {
    id: "mds-road",
    name: "MDS Road",
    axis: "horizontal",
    offsetM: 10,
    angleRad: -0.42,
    widthM: 18,
    kind: "arterial",
  },
  {
    id: "alekunwodo-road",
    name: "Alekunwodo Road",
    axis: "horizontal",
    offsetM: 98,
    angleRad: 0.42,
    widthM: 14,
    kind: "arterial",
  },
  {
    id: "ikirun-road",
    name: "Ikirun Road",
    axis: "horizontal",
    offsetM: -102,
    angleRad: -0.42,
    widthM: 14,
    kind: "arterial",
  },
  // Cardinal access streets preserve the four existing district portal contracts.
  { id: "olaiya-north-south-connector", axis: "vertical", offsetM: -40, widthM: 10, kind: "street" },
  { id: "olaiya-east-west-connector", axis: "horizontal", offsetM: 0, widthM: 10, kind: "street" },
  { id: "olaiya-west-local-street", axis: "vertical", offsetM: -160, widthM: 8, kind: "street" },
  { id: "olaiya-east-local-street", axis: "vertical", offsetM: 160, widthM: 8, kind: "street" },
  { id: "olaiya-north-local-street", axis: "horizontal", offsetM: -160, widthM: 8, kind: "street" },
  { id: "olaiya-south-local-street", axis: "horizontal", offsetM: 160, widthM: 8, kind: "street" },
  { id: "olaiya-plaza-access-street", axis: "horizontal", offsetM: -62, widthM: 8, kind: "street" },
  { id: "olaiya-salon-access-street", axis: "horizontal", offsetM: 58, widthM: 8, kind: "street" },
  { id: "olaiya-transit-access-street", axis: "horizontal", offsetM: 104, widthM: 8, kind: "street" },
];

const places: readonly DistrictPlace[] = [
  {
    id: "olaiya-commercial-plaza",
    label: "Olaiya Commercial Plaza",
    kind: "landmark",
    x: -82,
    z: -80,
    w: 34,
    d: 22,
    access: { x: -70, z: -62 },
  },
  {
    id: "olaiya-retail-bank-strip",
    label: "Retail & Bank Strip",
    kind: "shop",
    x: 76,
    z: -80,
    w: 38,
    d: 20,
    access: { x: 66, z: -62 },
  },
  {
    id: "olaiya-dele-cutz-salon-spa",
    label: "Dele Cutz Female Salon & Spa Compound",
    kind: "landmark",
    x: 112,
    z: 78,
    w: 30,
    d: 24,
    access: { x: 104, z: 58 },
  },
  {
    id: "olaiya-commuter-transit-bays",
    label: "Commuter Transit Bays — Korope & Keke",
    kind: "landmark",
    x: 0,
    z: 140,
    w: 82,
    d: 48,
    access: { x: 0, z: 104 },
  },
];

const doors = [
  { id: "olaiya-home-door", label: "Your home", x: -150, z: 112, w: 6, d: 6, to: "olaiya-home" },
];

const lots = fillLots(SIZE_M, roads, places, doors);
const fencedYards = fillYards(SIZE_M, roads, places, doors, lots);
const spares = fillSpares(SIZE_M, roads, places, doors, lots, fencedYards);
const yards = [...fencedYards, ...spares];
const trees = scatterTrees(
  SIZE_M,
  roads,
  [...places, ...doors, ...lots, ...spares],
  yards,
  12,
  150,
);

export const OLAIYA_JUNCTION: DistrictLayout = {
  slug: "olaiya-junction",
  name: "Olaiya Junction",
  sizeM: SIZE_M,
  roads,
  places,
  doors,
  exits: [
    { id: "olaiya-exit-north", edge: "north", toDistrict: "ogo-oluwa", offsetM: -40 },
    { id: "olaiya-exit-south", edge: "south", toDistrict: "old-garage", offsetM: -40 },
    { id: "olaiya-exit-east", edge: "east", toDistrict: "oke-fia", offsetM: 0 },
    { id: "olaiya-exit-west", edge: "west", toDistrict: "oja-oba", offsetM: 0 },
  ],
  lots,
  yards,
  trees,
};
