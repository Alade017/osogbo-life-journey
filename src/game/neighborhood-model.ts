import { OSOGBO_WORLD_NODES, type WorldMapCategory } from "../lib/city-world.ts";
import { DISTRICT_FEATURES } from "./district-features";
import { addFeatureBlocks, addHouseBlocks } from "./district-streets";
import { townAnchorForSlug, townDistrictForNeighborhoodSlug, townNeighborhoodArea } from "./town-neighborhood.ts";
import { townNameForSlug } from "../lib/town-names.ts";

/** District or place name from the town layout; falls back to the slug when the town has none. */
const areaName = (slug: string) => townNameForSlug(slug) ?? slug;

const TOWN_STYLE_OLAIYA = {
  ground: 0xd9c9ad,
  grid: 0xcbbd9f,
  road: 0x777872,
  paving: 0xc5b9a5,
  marking: 0xeee6d5,
  verticalRoad: { x: 340, width: 96 },
  horizontalRoad: { y: 300, height: 96 },
} as const;

export type WorldPoint = { x: number; y: number };
export type NeighborhoodNpcView = {
  id: string;
  name: string;
  role: string;
  activity: string;
  available: boolean;
  isPaused: boolean;
  activityKind: "walking" | "working" | "shopping" | "socializing" | "resting" | "sleeping";
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  isMoving: boolean;
};
export type NeighborhoodObject = {
  id: string;
  name: string;
  kind: "home" | "market" | "work" | "npc";
  /** undefined = district-wide; null = no dedicated catalogue; string = stable shop slug. */
  shopSlug?: string | null;
  /** When true, movement skips solid building AABB and relies on explicit wall/prop colliders. */
  walkIn?: boolean;
  x: number;
  y: number;
};
export type NeighborhoodObstacle = {
  id: string;
  kind:
    | "compound"
    | "shop"
    | "kiosk"
    | "wall"
    | "tree"
    | "streetlight"
    | "bench"
    | "bin"
    | "sign"
    | "landmark";
  label?: string;
  /** Venue-specific procedural facade style; independent of interaction or property data. */
  architectureVariant?: "market" | "food" | "bank" | "services";
  /** Marks a compound as a residential home rather than a decorative or unclassified compound. */
  residential?: boolean;
  /** Explicit south-facing-model orientation for a compound's gate, when it differs from the first arterial. */
  frontageSide?: -1 | 1;
  /** Procedural house form for a residential compound; visual only, never a property type source. */
  residentialArchetype?: "bungalow" | "flat" | "duplex";
  /** When true, rendered by modular zone components instead of generic WorldHouse/WorldStreetFurniture. */
  visualManaged?: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
};
export type NeighborhoodRoad = {
  id: string;
  axis: "horizontal" | "vertical";
  offset: number;
  width: number;
  type: "arterial" | "street" | "lane";
  start?: number;
  end?: number;
};
export type NeighborhoodPath = {
  id: string;
  from: WorldPoint;
  to: WorldPoint;
  width: number;
};
/** Procedural street props; their ground footprints participate in NPC and ambient movement collision. */
export type NeighborhoodDressingKind = "umbrella" | "jerrycans" | "water-tank" | "dye-vat" | "palm";

export type NeighborhoodDressing = {
  id: string;
  kind: NeighborhoodDressingKind;
  x: number;
  y: number;
  rotation?: number;
};

export type NeighborhoodArea = {
  /** Optional authored interaction layout; generated town areas omit it. */
  zoneLayout?: {
    drivewayCutouts?: readonly { roadId: string; side: number; start: number; end: number }[];
  };
  slug: string;
  /** District identity comes from the authored town landmark; location slugs are not district IDs. */
  districtId?: string;
  dressing?: readonly NeighborhoodDressing[];
  name: string;
  objects: readonly NeighborhoodObject[];
  obstacles?: readonly NeighborhoodObstacle[];
  roads?: readonly NeighborhoodRoad[];
  paths?: readonly NeighborhoodPath[];
  style: {
    ground: number;
    grid: number;
    road: number;
    paving: number;
    marking: number;
    verticalRoad: { x: number; width: number };
    horizontalRoad: { y: number; height: number };
  };
  marketStalls?: readonly WorldPoint[];
  /** A real model that covers a footprint in area coordinates; procedural buildings inside it are not drawn. */
  environment?: { url: string; x: number; y: number; width: number; height: number };
};
export const WORLD_SCALE = 160;
export const NEIGHBORHOOD_SIZE = { width: 640, height: 560 };
export const NEIGHBORHOOD_SCENE_BOUNDS = {
  left: -800,
  top: -660,
  width: 24 * WORLD_SCALE,
  height: 20 * WORLD_SCALE,
} as const;
/**
 * Olaiya is walked from the town data like every other place (see town-neighborhood). This export
 * keeps the name for the default fallback and for callers that want the Olaiya layout directly.
 */
/**
 * Olaiya's procedural street layout. Walkable places are authored from the town data, while
 * the internal Olaiya Central district anchor is deliberately not rendered as a street venue.
 * Each included place has a position and a road access point where players can stand.
 */
const OLAIYA_NORTH = 276; // road point on the north side of the market road
const OLAIYA_SOUTH = 324; // road point on the south side of the market road
const OLAIYA_PLACES = [
  {
    id: "olaiya-fuel-pumps",
    label: "Fuel & Go Forecourt Pumps",
    kind: "landmark",
    x: 450,
    y: 160,
    width: 110,
    height: 90,
    access: { x: 450, y: OLAIYA_NORTH },
  },
  {
    id: "olaiya-mini-mart",
    label: "Fuel & Go Mini-Mart",
    kind: "shop",
    architectureVariant: "market",
    x: 575,
    y: 160,
    width: 110,
    height: 100,
    access: { x: 575, y: OLAIYA_NORTH },
  },
  {
    id: "olaiya-vulcanizer",
    label: "Vulcanizer & Tire Corner",
    kind: "landmark",
    x: 690,
    y: 160,
    width: 100,
    height: 90,
    access: { x: 690, y: OLAIYA_NORTH },
  },
  {
    id: "olaiya-atm",
    label: "Meridian Bank ATM Alcove",
    kind: "landmark",
    x: 945,
    y: 165,
    width: 70,
    height: 70,
    access: { x: 945, y: OLAIYA_NORTH },
  },
  {
    id: "olaiya-bank-lobby",
    label: "Meridian Bank Customer Lobby",
    kind: "shop",
    architectureVariant: "bank",
    x: 1060,
    y: 150,
    width: 150,
    height: 120,
    access: { x: 1060, y: OLAIYA_NORTH },
  },
  {
    id: "olaiya-adire-vats",
    label: "Indigo Dye Vats & Zinc Shed",
    kind: "landmark",
    x: 1190,
    y: 160,
    width: 100,
    height: 100,
    access: { x: 1190, y: OLAIYA_NORTH },
  },
  {
    id: "olaiya-adire-racks",
    label: "Adire Drying & Folding Racks",
    kind: "landmark",
    x: 450,
    y: 450,
    width: 110,
    height: 100,
    access: { x: 450, y: OLAIYA_SOUTH },
  },
  {
    id: "olaiya-market-stalls",
    label: "Open Market Produce & Cloth Tables",
    kind: "landmark",
    x: 575,
    y: 450,
    width: 110,
    height: 100,
    access: { x: 575, y: OLAIYA_SOUTH },
  },
  {
    id: "olaiya-buka",
    label: "Mama Sikira Buka Kitchen",
    kind: "shop",
    architectureVariant: "food",
    x: 700,
    y: 450,
    width: 110,
    height: 100,
    access: { x: 700, y: OLAIYA_SOUTH },
  },
  {
    id: "olaiya-barber",
    label: "Beauty Salon & Spa",
    kind: "shop",
    architectureVariant: "services",
    x: 825,
    y: 450,
    width: 100,
    height: 100,
    access: { x: 825, y: OLAIYA_SOUTH },
  },
  {
    id: "olaiya-pos",
    label: "FastCash POS & Airtime Kiosk",
    kind: "kiosk",
    x: 945,
    y: 460,
    width: 60,
    height: 60,
    access: { x: 945, y: OLAIYA_SOUTH },
  },
  {
    id: "olaiya-accessory",
    label: "Iya Adire Style & Accessories",
    kind: "shop",
    architectureVariant: "market",
    x: 1060,
    y: 450,
    width: 110,
    height: 100,
    access: { x: 1060, y: OLAIYA_SOUTH },
  },
  {
    id: "olaiya-transit",
    label: "Keke Napep & Korope Loading Stand",
    kind: "landmark",
    x: 575,
    y: 740,
    width: 120,
    height: 60,
    access: { x: 575, y: 650 },
  },
] as const;

/** Where each Olaiya place stands and the road point players use to reach it. */
export const OLAIYA_SPOTS: Readonly<
  Record<string, { position: WorldPoint; accessPoint: WorldPoint }>
> = Object.fromEntries(
  OLAIYA_PLACES.map((place) => [
    place.id,
    { position: { x: place.x, y: place.y }, accessPoint: { x: place.access.x, y: place.access.y } },
  ]),
);

export const CITY_CENTRE_AREA: NeighborhoodArea = {
  slug: "city-centre",
  districtId: "olaiya",
  name: "Olaiya",
  objects: [
    { id: "home", name: "Olaiya homes", kind: "home", walkIn: true, x: 320, y: 300 },
    {
      id: "market",
      name: "Olaiya shops",
      kind: "market",
      walkIn: true,
      shopSlug: null,
      x: 575,
      y: OLAIYA_SOUTH,
    },
    {
      id: "work",
      name: "Olaiya opportunities",
      kind: "work",
      walkIn: true,
      x: 820,
      y: OLAIYA_NORTH,
    },
    { id: "npc", name: "Olaiya neighbour 1", kind: "npc", walkIn: true, x: 620, y: OLAIYA_NORTH },
    {
      id: "npc-2",
      name: "Olaiya neighbour 2",
      kind: "npc",
      walkIn: true,
      x: 1000,
      y: OLAIYA_SOUTH,
    },
    { id: "npc-3", name: "Olaiya neighbour 3", kind: "npc", walkIn: true, x: 880, y: OLAIYA_NORTH },
  ],
  roads: [
    { id: "olaiya-main-road", axis: "vertical", offset: 60, width: 96, type: "arterial" },
    { id: "olaiya-market-road", axis: "horizontal", offset: 300, width: 96, type: "arterial" },
    { id: "olaiya-east-road", axis: "vertical", offset: 1300, width: 96, type: "street" },
    { id: "olaiya-transit-lane", axis: "horizontal", offset: 650, width: 80, type: "street" },
    { id: "olaiya-south-road", axis: "horizontal", offset: 950, width: 96, type: "arterial" },
  ],
  obstacles: [
    ...OLAIYA_PLACES.map((place) => ({
      id: place.id,
      kind: place.kind,
      ...(place.architectureVariant ? { architectureVariant: place.architectureVariant } : {}),
      label: place.label,
      x: place.x,
      y: place.y,
      width: place.width,
      height: place.height,
    })),
    { id: "olaiya-tree-0", kind: "tree", x: 180, y: 80, width: 24, height: 24 },
    { id: "olaiya-tree-1", kind: "tree", x: 180, y: 1120, width: 24, height: 24 },
    { id: "olaiya-tree-2", kind: "tree", x: 1480, y: 80, width: 24, height: 24 },
    { id: "olaiya-tree-3", kind: "tree", x: 1480, y: 1120, width: 24, height: 24 },
    { id: "olaiya-tree-4", kind: "tree", x: 1200, y: 520, width: 24, height: 24 },
    { id: "olaiya-tree-5", kind: "tree", x: 1200, y: 800, width: 24, height: 24 },
    // Five authored NPC residential plots. Their 7 m footprints preserve the standard
    // NPC house minimum plot and sit outside all existing roads, street places and trees.
    { id: "city-centre-compound-npc-01", kind: "compound", residential: true, residentialArchetype: "bungalow", frontageSide: 1, x: 1480, y: 793, width: 187, height: 187 },
    { id: "city-centre-compound-npc-02", kind: "compound", residential: true, residentialArchetype: "flat", frontageSide: -1, x: 227, y: 464, width: 187, height: 187 },
    { id: "city-centre-compound-npc-03", kind: "compound", residential: true, residentialArchetype: "duplex", frontageSide: 1, x: 800, y: 793, width: 187, height: 187 },
    { id: "city-centre-compound-npc-04", kind: "compound", residential: true, residentialArchetype: "bungalow", frontageSide: 1, x: 400, y: 793, width: 187, height: 187 },
    { id: "city-centre-compound-npc-05", kind: "compound", residential: true, residentialArchetype: "flat", frontageSide: -1, x: 1467, y: 464, width: 187, height: 187 },
  ],
  paths: OLAIYA_PLACES.map((place) => {
    const northSide = place.y < OLAIYA_NORTH;
    const southSide = place.y > OLAIYA_SOUTH;
    const frontageY = northSide
      ? place.y + place.height / 2 + 12
      : southSide
        ? place.y - place.height / 2 - 12
        : place.access.y;
    return {
      id: `${place.id}-pedestrian-approach`,
      from: { x: place.access.x, y: place.access.y },
      to: { x: place.x, y: frontageY },
      width: 12,
    };
  }),
  dressing: [
    { id: "olaiya-market-umbrella-west", kind: "umbrella", x: 350, y: 550, rotation: 0.2 },
    { id: "olaiya-market-umbrella-east", kind: "umbrella", x: 1120, y: 550, rotation: -0.15 },
    { id: "olaiya-adire-dye-vat", kind: "dye-vat", x: 420, y: 550, rotation: 0.1 },
    { id: "olaiya-water-jerrycans", kind: "jerrycans", x: 520, y: 550, rotation: 0 },
    { id: "olaiya-north-palm", kind: "palm", x: 220, y: 220, rotation: 0.4 },
    { id: "olaiya-east-palm", kind: "palm", x: 1420, y: 220, rotation: -0.3 },
  ],
  style: TOWN_STYLE_OLAIYA,

};

/** A second, data-backed street layout for the seeded Oja-Oba Market destination. */
export const OJA_OBA_AREA: NeighborhoodArea = {
  slug: "oja-oba",
  districtId: "oja-oba",
  dressing: [
    { id: "market-umbrella-west", kind: "umbrella", x: 24, y: 110 },
    { id: "market-umbrella-north", kind: "umbrella", x: 24, y: 160 },
    { id: "market-dye-vat", kind: "dye-vat", x: 400, y: 150 },
    { id: "market-jerrycans", kind: "jerrycans", x: 214, y: 175 },
    { id: "market-palm", kind: "palm", x: 580, y: 430 },
  ],
  name: "Oja-Oba Market",
  roads: [
    { id: "market-spine", axis: "vertical", offset: 270, width: 92, type: "street" },
    { id: "market-crossing", axis: "horizontal", offset: 236, width: 92, type: "arterial" },
    {
      id: "loading-access",
      axis: "horizontal",
      offset: 480,
      width: 42,
      type: "lane",
      start: 270,
      end: 540,
    },
  ],
  paths: [
    { id: "courtyard-approach", from: { x: 515, y: 165 }, to: { x: 515, y: 236 }, width: 14 },
    { id: "stalls-approach", from: { x: 145, y: 165 }, to: { x: 145, y: 236 }, width: 14 },
    { id: "produce-stall-approach", from: { x: 65, y: 110 }, to: { x: 65, y: 236 }, width: 10 },
    { id: "grains-stall-approach", from: { x: 115, y: 110 }, to: { x: 115, y: 236 }, width: 10 },
    { id: "household-stall-approach", from: { x: 165, y: 110 }, to: { x: 165, y: 236 }, width: 10 },
    { id: "loading-yard-approach", from: { x: 500, y: 420 }, to: { x: 500, y: 480 }, width: 14 },
  ],
  obstacles: [
    { id: "produce-stall-west", kind: "kiosk", x: 65, y: 65, width: 38, height: 28 },
    { id: "produce-stall-centre", kind: "kiosk", x: 115, y: 65, width: 38, height: 28 },
    { id: "produce-stall-east", kind: "kiosk", x: 165, y: 65, width: 38, height: 28 },
    { id: "market-shade-tree", kind: "tree", x: 50, y: 350, width: 36, height: 36 },
    { id: "trader-bench", kind: "bench", x: 90, y: 390, width: 48, height: 20 },
    { id: "market-waste-point", kind: "bin", x: 375, y: 325, width: 22, height: 22 },
    { id: "market-crossing-light", kind: "streetlight", x: 205, y: 300, width: 18, height: 18 },
  ],
  objects: [
    { id: "home", name: "Market-side courtyard", kind: "home", x: 515, y: 165 },
    {
      id: "market",
      name: "Oja-Oba stalls",
      kind: "market",
      shopSlug: "market-sales-stall",
      x: 145,
      y: 200,
    },
    { id: "work", name: "Market loading yard", kind: "work", x: 500, y: 420 },
    {
      id: "oja-oba-produce-stall",
      name: "Fresh produce stall",
      kind: "market",
      shopSlug: null,
      x: 65,
      y: 110,
    },
    {
      id: "oja-oba-grain-stall",
      name: "Grains and staples stall",
      kind: "market",
      shopSlug: null,
      x: 115,
      y: 110,
    },
    {
      id: "oja-oba-household-stall",
      name: "Household goods stall",
      kind: "market",
      shopSlug: null,
      x: 165,
      y: 110,
    },
    { id: "npc", name: "Ayo · market trader", kind: "npc", x: 155, y: 420 },
  ],
  style: {
    ground: 0xeee5d2,
    grid: 0xded2ba,
    road: 0xb8b5a5,
    paving: 0xe1cfaa,
    marking: 0xfff8e7,
    verticalRoad: { x: 270, width: 92 },
    horizontalRoad: { y: 236, height: 92 },
  },
  marketStalls: [
    { x: 65, y: 65 },
    { x: 115, y: 65 },
    { x: 165, y: 65 },
  ],
};

const AREA_STYLE_BY_CATEGORY: Record<WorldMapCategory, NeighborhoodArea["style"]> = {
  residential: {
    ground: 0xe8eedf,
    grid: 0xd3dfcb,
    road: 0xbac6b4,
    paving: 0xe8ddbd,
    marking: 0xfffaf0,
    verticalRoad: { x: 278, width: 84 },
    horizontalRoad: { y: 260, height: 80 },
  },
  commercial: {
    ground: 0xeee5d2,
    grid: 0xded2ba,
    road: 0xb8b5a5,
    paving: 0xe1cfaa,
    marking: 0xfff8e7,
    verticalRoad: { x: 270, width: 92 },
    horizontalRoad: { y: 236, height: 92 },
  },
  work_industrial: {
    ground: 0xe1e3df,
    grid: 0xcdd1cc,
    road: 0xaeb3b0,
    paving: 0xd4d0c4,
    marking: 0xfff7dc,
    verticalRoad: { x: 286, width: 96 },
    horizontalRoad: { y: 250, height: 88 },
  },
  education: {
    ground: 0xe6eddf,
    grid: 0xcbd9c3,
    road: 0xb7c1ae,
    paving: 0xe7ddbb,
    marking: 0xfffae8,
    verticalRoad: { x: 256, width: 88 },
    horizontalRoad: { y: 246, height: 96 },
  },
  health: {
    ground: 0xe5eeeb,
    grid: 0xcbd9d5,
    road: 0xb2c1bc,
    paving: 0xe7e2d0,
    marking: 0xfffdf0,
    verticalRoad: { x: 280, width: 88 },
    horizontalRoad: { y: 254, height: 82 },
  },
  transport: {
    ground: 0xece7d9,
    grid: 0xd8d0bd,
    road: 0xb7b1a1,
    paving: 0xdfd2ad,
    marking: 0xfff3d5,
    verticalRoad: { x: 266, width: 104 },
    horizontalRoad: { y: 240, height: 100 },
  },
  government: {
    ground: 0xe7e9df,
    grid: 0xd1d6c8,
    road: 0xb5b9ae,
    paving: 0xe4dec8,
    marking: 0xfff8e8,
    verticalRoad: { x: 274, width: 92 },
    horizontalRoad: { y: 258, height: 84 },
  },
  recreation: {
    ground: 0xe5eddf,
    grid: 0xcbd9c2,
    road: 0xb8c2ae,
    paving: 0xe7dbb9,
    marking: 0xfff9e5,
    verticalRoad: { x: 250, width: 92 },
    horizontalRoad: { y: 244, height: 88 },
  },
  water_nature: {
    ground: 0xe0ede4,
    grid: 0xc5d9ce,
    road: 0xb0c2b9,
    paving: 0xe1ddc0,
    marking: 0xfffae8,
    verticalRoad: { x: 284, width: 84 },
    horizontalRoad: { y: 248, height: 86 },
  },
};

const LEGACY_AREA_NODES: Readonly<Record<string, { name: string; category: WorldMapCategory }>> = {
  residential: { name: "Residential District", category: "residential" },
  "business-district": { name: "Business District", category: "commercial" },
};

const AREA_ANCHOR_SETS = [
  [
    { x: 150, y: 155 },
    { x: 490, y: 155 },
    { x: 490, y: 435 },
    { x: 150, y: 435 },
  ],
  [
    { x: 490, y: 155 },
    { x: 150, y: 155 },
    { x: 150, y: 435 },
    { x: 490, y: 435 },
  ],
  [
    { x: 150, y: 435 },
    { x: 490, y: 435 },
    { x: 490, y: 155 },
    { x: 150, y: 155 },
  ],
  [
    { x: 490, y: 435 },
    { x: 150, y: 435 },
    { x: 150, y: 155 },
    { x: 490, y: 155 },
  ],
] as const;

/** Outer edge spots where filler buildings and trees may stand, away from the centre. */
const PERIMETER_SPOTS: readonly WorldPoint[] = [
  { x: 20, y: 20 },
  { x: 620, y: 20 },
  { x: 20, y: 540 },
  { x: 620, y: 540 },
  { x: 20, y: 300 },
  { x: 620, y: 300 },
  { x: 320, y: 20 },
  { x: 320, y: 540 },
  { x: 20, y: 200 },
  { x: 620, y: 420 },
];
const PERIMETER_MAX = 6;

function footprintFor(index: number) {
  return index % 3 === 2
    ? { kind: "compound" as const, width: 96, height: 56 }
    : { kind: "tree" as const, width: 38, height: 38 };
}

/** True when a box centred on `spot` clears a road's surface by `gap`. */
function clearsRoad(
  spot: WorldPoint,
  width: number,
  height: number,
  road: NeighborhoodRoad,
  gap: number,
) {
  if (road.axis === "vertical") {
    return Math.abs(spot.x - road.offset) > road.width / 2 + width / 2 + gap;
  }
  return Math.abs(spot.y - road.offset) > road.width / 2 + height / 2 + gap;
}

function overlapsBox(
  spot: WorldPoint,
  width: number,
  height: number,
  box: { x: number; y: number; width: number; height: number },
  gap: number,
) {
  return (
    Math.abs(spot.x - box.x) < (width + box.width) / 2 + gap &&
    Math.abs(spot.y - box.y) < (height + box.height) / 2 + gap
  );
}

/**
 * Filler perimeter: a few trees and walled compounds on the outer edge, placed clear of roads,
 * the hero objects and the fixed obstacles. The start spot follows the seed, so each
 * neighbourhood gets its own skyline without moving between visits.
 */
export function perimeterObstacles(
  seed: number,
  roads: readonly NeighborhoodRoad[],
  objects: readonly NeighborhoodObject[],
  obstacles: readonly NeighborhoodObstacle[],
): NeighborhoodObstacle[] {
  const roadGap = 8;
  const gap = 12;
  const free = PERIMETER_SPOTS.map((spot, index) => ({
    spot,
    index,
    ...footprintFor(index),
  })).filter(
    ({ spot, width, height }) =>
      roads.every((road) => clearsRoad(spot, width, height, road, roadGap)) &&
      objects.every(
        (object) =>
          !overlapsBox(
            spot,
            width,
            height,
            { x: object.x, y: object.y, width: 40, height: 40 },
            gap,
          ),
      ) &&
      obstacles.every((box) => !overlapsBox(spot, width, height, box, gap)),
  );
  if (free.length === 0) return [];
  const start = seed % free.length;
  const ordered = [...free.slice(start), ...free.slice(0, start)];
  return ordered.slice(0, PERIMETER_MAX).map(({ spot, index, kind, width, height }) => ({
    id: `perimeter-${kind}-${index}`,
    kind,
    x: spot.x,
    y: spot.y,
    width,
    height,
  }));
}

function addPerimeter(area: NeighborhoodArea, seed: number): NeighborhoodArea {
  const objects = area.objects ?? [];
  const obstacles = area.obstacles ?? [];
  return {
    ...area,
    obstacles: [...obstacles, ...perimeterObstacles(seed, area.roads ?? [], objects, obstacles)],
  };
}

function generatedNeighborhoodArea(
  slug: string,
  name: string,
  category: WorldMapCategory,
): NeighborhoodArea {
  const seed = [...slug].reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 7);
  const variant = seed % AREA_ANCHOR_SETS.length;
  const anchors = AREA_ANCHOR_SETS[variant]!;
  const [home, market, work, npc] = anchors;
  const verticalMain = 270 + ((seed >>> 3) % 81);
  const horizontalMain = 250 + ((seed >>> 11) % 101);
  const westStreet = 70 + ((seed >>> 17) % 101);
  const eastStreet = 470 + ((seed >>> 23) % 101);
  const northLane = 70 + ((seed >>> 7) % 71);
  const southStreet = 460 + ((seed >>> 13) % 91);
  const outerShopX = 70 + ((seed >>> 19) % 81);
  const outerShopY = 70 + ((seed >>> 9) % 71);
  const furnitureX = seed % 2 === 0 ? 80 : 520;
  const furnitureY = seed % 3 === 0 ? 100 : 500;
  const pedestrianY = horizontalMain + (seed % 2 === 0 ? 62 : -62);
  const npcNames = [`Neighbour in ${name}`, `Shopper in ${name}`, `Street vendor in ${name}`];
  const district = townDistrictForNeighborhoodSlug(slug);
  const area: NeighborhoodArea = {
    slug,
    ...(district ? { districtId: district.id } : {}),
    name,
    roads: [
      {
        id: "district-arterial-north-south",
        axis: "vertical",
        offset: verticalMain,
        width: 76 + (seed % 25),
        type: "arterial",
      },
      {
        id: "district-arterial-east-west",
        axis: "horizontal",
        offset: horizontalMain,
        width: 76 + ((seed >>> 5) % 25),
        type: "arterial",
      },
      {
        id: "district-west-street",
        axis: "vertical",
        offset: westStreet,
        width: 48,
        type: "street",
      },
      {
        id: "district-east-street",
        axis: "vertical",
        offset: eastStreet,
        width: 54,
        type: "street",
      },
      { id: "district-north-lane", axis: "horizontal", offset: northLane, width: 42, type: "lane" },
      {
        id: "district-south-street",
        axis: "horizontal",
        offset: southStreet,
        width: 52,
        type: "street",
      },
    ],
    paths: [
      {
        id: "district-home-access",
        from: { x: home.x, y: home.y + 38 },
        to: { x: home.x, y: southStreet },
        width: 12,
      },
      {
        id: "district-market-approach",
        from: { x: market.x, y: northLane },
        to: { x: market.x, y: market.y - 36 },
        width: 12,
      },
    ],
    objects: [
      { id: "home", name: `${name} homes`, kind: "home", ...home },
      { id: "market", name: `${name} shops`, kind: "market", ...market },
      { id: "work", name: `${name} opportunities`, kind: "work", ...work },
      { id: "npc", name: npcNames[0]!, kind: "npc", ...npc },
      {
        id: "pedestrian-market",
        name: npcNames[1]!,
        kind: "npc",
        x: verticalMain + (seed % 2 === 0 ? 96 : -96),
        y: pedestrianY,
      },
      {
        id: "pedestrian-crossing",
        name: npcNames[2]!,
        kind: "npc",
        x: verticalMain + (seed % 2 === 0 ? -96 : 96),
        y: pedestrianY + 110,
      },
    ],
    obstacles: [
      {
        id: "district-corner-shop",
        kind: seed % 2 === 0 ? "shop" : "kiosk",
        x: outerShopX,
        y: northLane + 160,
        width: seed % 2 === 0 ? 92 : 66,
        height: seed % 2 === 0 ? 58 : 46,
      },
      {
        id: "district-community-compound",
        kind: "compound",
        x: 560,
        y: 510,
        width: 138,
        height: 82,
      },
      {
        id: "district-landmark",
        kind: "landmark",
        label: name.toUpperCase(),
        x: 60,
        y: 500,
        width: 58,
        height: 38,
      },
      {
        id: "district-shade-tree",
        kind: "tree",
        x: 60,
        y: 150,
        width: 38,
        height: 38,
      },
      {
        id: "district-streetlight",
        kind: "streetlight",
        x: furnitureX,
        y: furnitureY,
        width: 20,
        height: 20,
      },
      {
        id: "district-bench",
        kind: "bench",
        x: furnitureX - 56,
        y: furnitureY + 45,
        width: 52,
        height: 22,
      },
      {
        id: "district-bin",
        kind: "bin",
        x: furnitureX + 52,
        y: furnitureY + 42,
        width: 20,
        height: 20,
      },
    ],
    style: AREA_STYLE_BY_CATEGORY[category],
  };
  return addHouseBlocks(addFeatureBlocks(addPerimeter(area, seed), DISTRICT_FEATURES[slug] ?? []));
}

/**
 * Fuel and Go: a hand-built filling station. The entrance is on the west road at (320, 300), and
 * the forecourt lies east of it, from x 600 to about 1085. Pump islands and the shop are solid,
 * and the walkway from the entrance to the forecourt is kept clear.
 */
export const FUEL_AND_GO_AREA: NeighborhoodArea = {
  slug: "fuel-and-go",
  name: "Fuel and Go",
  objects: [
    { id: "market", name: "Fuel and Go shop", kind: "market", shopSlug: null, x: 1000, y: 300 },
  ],
  dressing: [
    { id: "fuel-water-tank", kind: "water-tank", x: 1110, y: 190 },
    { id: "fuel-jerrycans", kind: "jerrycans", x: 930, y: 420 },
    { id: "fuel-umbrella", kind: "umbrella", x: 700, y: 430 },
    { id: "fuel-palm", kind: "palm", x: 1200, y: 500 },
  ],
  roads: [
    { id: "fuel-main-road", axis: "horizontal", offset: 300, width: 84, type: "arterial" },
    { id: "fuel-approach-road", axis: "vertical", offset: 320, width: 60, type: "street" },
  ],
  paths: [
    { id: "fuel-forecourt-walkway", from: { x: 320, y: 300 }, to: { x: 600, y: 300 }, width: 14 },
  ],
  obstacles: [
    { id: "fuel-pump-island-north-west", kind: "kiosk", x: 760, y: 250, width: 40, height: 22 },
    { id: "fuel-pump-island-south-west", kind: "kiosk", x: 760, y: 350, width: 40, height: 22 },
    { id: "fuel-pump-island-north-east", kind: "kiosk", x: 900, y: 250, width: 40, height: 22 },
    { id: "fuel-pump-island-south-east", kind: "kiosk", x: 900, y: 350, width: 40, height: 22 },
    {
      id: "fuel-and-go-shop",
      kind: "shop",
      label: "Fuel and Go",
      x: 1000,
      y: 300,
      width: 110,
      height: 150,
    },
    { id: "fuel-forecourt-bin", kind: "bin", x: 1040, y: 470, width: 16, height: 16 },
  ],
  environment: {
    url: "/models/environments/fuel-station/filling-station-forecourt.glb",
    x: 842,
    y: 300,
    width: 485,
    height: 445,
  },
  style: {
    ground: 0xe8eedf,
    grid: 0xd3dfcb,
    road: 0xbac6b4,
    paving: 0xe8ddbd,
    marking: 0xfffaf0,
    verticalRoad: { x: 320, width: 60 },
    horizontalRoad: { y: 300, height: 84 },
  },
};

/**
 * Hillview's residential layout is exported to the Blender environment pipeline. Olaiya is
 * rendered procedurally by R3F from its obstacle, road, path, and dressing data; keep those
 * authored footprints aligned with the same collision and movement coordinates.
 */
export const OKE_FIA_AREA: NeighborhoodArea = {
  slug: "oke-fia",
  districtId: "oke-fia",
  name: areaName("oke-fia"),
  objects: [
    { id: "home", name: "Oke-Fia homes", kind: "home", shopSlug: null, x: 600, y: 233 },
    { id: "market", name: "Oke-Fia Mini-Mart", kind: "market", shopSlug: null, x: 293, y: 207 },
    { id: "work", name: "Estate Security Post", kind: "work", shopSlug: null, x: 213, y: 220 },
    {
      id: "npc",
      name: `Gardener in ${areaName("oke-fia")}`,
      kind: "npc",
      shopSlug: null,
      x: 507,
      y: 340,
    },
  ],
  roads: [
    { id: "hillview-boulevard", axis: "horizontal", offset: 300, width: 213, type: "arterial" },
    { id: "hillview-service-road", axis: "vertical", offset: 400, width: 67, type: "street" },
    { id: "hillview-east-road", axis: "vertical", offset: 1150, width: 67, type: "street" },
    { id: "hillview-south-road", axis: "horizontal", offset: 840, width: 107, type: "street" },
  ],
  obstacles: [
    { id: "oke-fia-compound-ne", kind: "compound", residential: true, x: 600, y: 87, width: 293, height: 173 },
    { id: "oke-fia-compound-se", kind: "compound", residential: true, x: 600, y: 513, width: 293, height: 173 },
    { id: "oke-fia-compound-sw", kind: "compound", residential: true, x: 160, y: 513, width: 213, height: 173 },
    { id: "oke-fia-compound-n-east", kind: "compound", residential: true, x: 953, y: 87, width: 213, height: 173 },
    { id: "oke-fia-compound-n-far", kind: "compound", residential: true, x: 1380, y: 87, width: 293, height: 173 },
    { id: "oke-fia-compound-s-east", kind: "compound", residential: true, x: 953, y: 513, width: 213, height: 173 },
    { id: "oke-fia-compound-s-far", kind: "compound", residential: true, x: 1380, y: 513, width: 293, height: 173 },
    { id: "oke-fia-compound-c-w", kind: "compound", residential: true, x: 160, y: 695, width: 213, height: 173 },
    { id: "oke-fia-compound-c-mid", kind: "compound", residential: true, x: 600, y: 695, width: 293, height: 173 },
    { id: "oke-fia-compound-c-east", kind: "compound", residential: true, x: 953, y: 695, width: 213, height: 173 },
    { id: "oke-fia-compound-c-far", kind: "compound", residential: true, x: 1380, y: 695, width: 293, height: 173 },
    { id: "oke-fia-compound-d-w", kind: "compound", residential: true, x: 160, y: 1000, width: 213, height: 173 },
    { id: "oke-fia-compound-d-mid", kind: "compound", residential: true, x: 600, y: 1000, width: 293, height: 173 },
    { id: "oke-fia-compound-d-east", kind: "compound", residential: true, x: 953, y: 1000, width: 213, height: 173 },
    { id: "oke-fia-compound-d-far", kind: "compound", residential: true, x: 1380, y: 1000, width: 293, height: 173 },
    {
      id: "oke-fia-estate-mini-mart",
      kind: "shop",
      label: "Oke-Fia Mini-Mart",
      x: 293,
      y: 73,
      width: 107,
      height: 107,
    },
    {
      id: "oke-fia-gatehouse",
      kind: "landmark",
      label: "Estate Security Post",
      x: 173,
      y: 73,
      width: 107,
      height: 107,
    },
    { id: "oke-fia-pos-kiosk", kind: "kiosk", label: "POS", x: 320, y: 473, width: 40, height: 40 },
    { id: "oke-fia-tree-0", kind: "tree", x: 67, y: 33, width: 24, height: 24 },
    { id: "oke-fia-tree-1", kind: "tree", x: 27, y: 460, width: 24, height: 24 },
    { id: "oke-fia-tree-2", kind: "tree", x: 773, y: 460, width: 24, height: 24 },
    { id: "oke-fia-tree-3", kind: "tree", x: 768, y: 20, width: 24, height: 24 },
    { id: "oke-fia-tree-4", kind: "tree", x: 1573, y: 17, width: 24, height: 24 },
    { id: "oke-fia-tree-5", kind: "tree", x: 1573, y: 1177, width: 24, height: 24 },
    { id: "oke-fia-tree-6", kind: "tree", x: 27, y: 1177, width: 24, height: 24 },
    {
      id: "district-feature-0",
      kind: "landmark",
      label: "Eateries",
      x: 60,
      y: 120,
      width: 60,
      height: 40,
    },
    {
      id: "district-feature-1",
      kind: "landmark",
      label: "Small Shops",
      x: 330,
      y: 530,
      width: 60,
      height: 40,
    },
    {
      id: "district-feature-2",
      kind: "landmark",
      label: "Gym",
      x: 150,
      y: 160,
      width: 60,
      height: 40,
    },
  ],
  environment: {
    url: "/models/environments/neighborhoods/hillview-quarter.glb",
    x: 800,
    y: 600,
    width: 1600,
    height: 1200,
  },
  style: {
    ground: 0xa8bd8c,
    grid: 0x9db07f,
    road: 0x777872,
    paving: 0xc5b9a5,
    marking: 0xeee6d5,
    verticalRoad: { x: 400, width: 67 },
    horizontalRoad: { y: 300, height: 213 },
  },
};

const generatedAreas = Object.fromEntries(
  [
    ...Object.values(OSOGBO_WORLD_NODES),
    ...Object.entries(LEGACY_AREA_NODES).map(([slug, node]) => ({ slug, ...node })),
  ].map((node) => [node.slug, generatedNeighborhoodArea(node.slug, node.name, node.category)]),
);

export const NEIGHBORHOOD_AREAS: Readonly<Record<string, NeighborhoodArea>> = {
  ...generatedAreas,
  [FUEL_AND_GO_AREA.slug]: FUEL_AND_GO_AREA,
  [OKE_FIA_AREA.slug]: OKE_FIA_AREA,
  [CITY_CENTRE_AREA.slug]: CITY_CENTRE_AREA,
  [OJA_OBA_AREA.slug]: addHouseBlocks(OJA_OBA_AREA),
};
export const NEIGHBORHOOD_OBJECTS = CITY_CENTRE_AREA.objects;

/**
 * Places kept as hand-built layouts (custom GLB environment or bespoke zones). Every other place
 * with a landmark in the town data is walked from that data.
 */
const HAND_BUILT_SLUGS: ReadonlySet<string> = new Set([
  FUEL_AND_GO_AREA.slug,
  OJA_OBA_AREA.slug,
  OKE_FIA_AREA.slug,
]);
const townAreaCache = new Map<string, NeighborhoodArea>();

function townAreaForSlug(slug: string): NeighborhoodArea | null {
  if (slug === CITY_CENTRE_AREA.slug) return CITY_CENTRE_AREA;
  if (HAND_BUILT_SLUGS.has(slug)) return null;
  const anchor = townAnchorForSlug(slug);
  if (!anchor) return null;
  const cached = townAreaCache.get(anchor.id);
  if (cached) return cached;
  const node = Object.values(OSOGBO_WORLD_NODES).find((item) => item.slug === slug);
  const town = townNeighborhoodArea(
    anchor,
    slug === CITY_CENTRE_AREA.slug ? CITY_CENTRE_AREA.name : (node?.name ?? anchor.label),
  );
  // District-root town scenes need residential plots even when they have no extra feature blocks.
  const features = DISTRICT_FEATURES[slug];
  const isDistrictRoot = townDistrictForNeighborhoodSlug(slug) !== null;
  const area = (features || isDistrictRoot)
    ? addHouseBlocks(addFeatureBlocks(town, features ?? []))
    : town;
  townAreaCache.set(anchor.id, area);
  return area;
}

export function neighborhoodAreaForSlug(slug: string | null | undefined): NeighborhoodArea {
  if (slug) {
    const fromTown = townAreaForSlug(slug);
    if (fromTown) return fromTown;
    const known = NEIGHBORHOOD_AREAS[slug];
    if (known) return known;
    const district = townDistrictForNeighborhoodSlug(slug);
    if (district) return generatedNeighborhoodArea(
      slug,
      district.name,
      categoryForDistrictTheme(district.theme),
    );
  }
  return CITY_CENTRE_AREA;
}

const DISTRICT_THEME_CATEGORIES: Readonly<Record<string, WorldMapCategory>> = {
  transport: "transport",
  market: "commercial",
  residential: "residential",
  outskirts: "water_nature",
  school: "education",
  leisure: "recreation",
};

function categoryForDistrictTheme(theme: string | undefined): WorldMapCategory {
  return (theme && DISTRICT_THEME_CATEGORIES[theme]) || DEFAULT_AREA_CATEGORY;
}

const WORLD_MAP_CATEGORIES: readonly WorldMapCategory[] = [
  "residential",
  "commercial",
  "work_industrial",
  "education",
  "health",
  "transport",
  "government",
  "recreation",
  "water_nature",
];
/** Category used when a database row has no recognised map category. */
const DEFAULT_AREA_CATEGORY: WorldMapCategory = "commercial";
const locationAreaCache = new Map<string, NeighborhoodArea>();

/**
 * Every active location gets its own playable area. Hand-built and registry areas are reused;
 * any other place is generated from its own database name and category, so the client and the
 * multiplayer server derive the same layout from the same row.
 */
export function neighborhoodAreaForLocation(location: {
  slug: string;
  name?: string | null;
  map_category?: string | null;
}): NeighborhoodArea {
  const fromTown = townAreaForSlug(location.slug);
  if (fromTown) return fromTown;
  const known = NEIGHBORHOOD_AREAS[location.slug];
  if (known) return known;
  const cached = locationAreaCache.get(location.slug);
  if (cached) return cached;
  const district = townDistrictForNeighborhoodSlug(location.slug);
  const category =
    WORLD_MAP_CATEGORIES.find((value) => value === location.map_category) ??
    categoryForDistrictTheme(district?.theme);
  const area = generatedNeighborhoodArea(
    location.slug,
    location.name ?? district?.name ?? location.slug,
    category,
  );
  locationAreaCache.set(location.slug, area);
  return area;
}
export function neighborhoodOrigin(entrance: WorldPoint, checkpoint: WorldPoint): WorldPoint {
  // Preserve old checkpoints outside the entrance block rather than snapping them.
  const anchor =
    Math.abs(checkpoint.x - entrance.x) <= 1.7 && Math.abs(checkpoint.y - entrance.y) <= 1.6
      ? entrance
      : { x: Math.floor(checkpoint.x / 3) * 3 + 1.5, y: Math.floor(checkpoint.y / 3) * 3 + 1.5 };
  return { x: Math.max(1.8, Math.min(12.2, anchor.x)), y: Math.max(1.9, Math.min(10.3, anchor.y)) };
}
/** Stable origin shared by every player in an area; per-checkpoint origins desync peers. */
export function neighborhoodAreaOrigin(entrance: WorldPoint): WorldPoint {
  return neighborhoodOrigin(entrance, entrance);
}
export function toScene(point: WorldPoint, origin: WorldPoint): WorldPoint {
  return {
    x: 320 + (point.x - origin.x) * WORLD_SCALE,
    y: 300 + (point.y - origin.y) * WORLD_SCALE,
  };
}
export function toWorld(point: WorldPoint, origin: WorldPoint): WorldPoint {
  return {
    x: Math.round((origin.x + (point.x - 320) / WORLD_SCALE) * 10000) / 10000,
    y: Math.round((origin.y + (point.y - 300) / WORLD_SCALE) * 10000) / 10000,
  };
}
/** Existing authoritative movement window expressed in the area's scene coordinates. */
export function neighborhoodSceneBounds(origin: WorldPoint) {
  const corner = toScene({ x: 0, y: 0 }, origin);
  return { left: corner.x, top: corner.y, width: 24 * WORLD_SCALE, height: 20 * WORLD_SCALE };
}

export function nearestInteraction(
  point: WorldPoint,
  objects: readonly NeighborhoodObject[] = NEIGHBORHOOD_OBJECTS,
): NeighborhoodObject | null {
  let nearest: NeighborhoodObject | null = null;
  let distance = 65;
  for (const object of objects) {
    const next = Math.hypot(point.x - object.x, point.y - object.y);
    if (next < distance) {
      nearest = object;
      distance = next;
    }
  }
  return nearest;
}
export function validCheckpoint(point: WorldPoint): boolean {
  return (
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    point.x >= 0 &&
    point.x <= 24 &&
    point.y >= 0 &&
    point.y <= 20
  );
}
