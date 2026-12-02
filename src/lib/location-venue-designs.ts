import { hospital, hospitalRoomNotes, hospitalRooms } from "@/game/specialist-hospital";
import { specialistHospital } from "@/lib/specialist-hospital-location";
import { veterinaryClinic } from "@/lib/veterinary-clinic-location";
import { RESIDENTIAL_COMPOUND, compoundFeatures } from "@/game/residential-compound";
import type { BankInteriorVariant } from "@/game/bank-interiors";
import { WORLD_PALETTE } from "@/components/3d/world-theme";
import { WORKPLACE_LAYOUT, type WorkplaceFeature } from "@/game/workplace-layout";
import { FOOD_VENUE_LAYOUTS, type FoodVenueVariant } from "@/game/food-venue-layout";
export type VenueFixtureKind =
  "counter" | "table" | "bench" | "shelf" | "screen" | "display" | "planter" | "seat";

export type TailoringFixtureModel = "sewing" | "fabric" | "cutting" | "garments" | "fitting" | "reception";

export type VenueFixture = {
  tailoringModel?: TailoringFixtureModel;
  workplaceFeature?: WorkplaceFeature;
  id: string;
  label: string;
  detail: string;
  kind: VenueFixtureKind;
  position: [number, number];
};

/** A restyled environment model for a venue interior, from public/models/environments. */
export type VenueEnvironment = {
  url: string;
  /** Hours (game clock) when the trading shutter is up. Omit for venues without a shutter. */
  trading?: { openHour: number; closeHour: number };
};

export type LocationVenueDesign = {
  civicService?: "police" | "civic" | "fire-rescue";
  bankInterior?: BankInteriorVariant;
  transportPark?: boolean;
  sceneBounds?: { width: number; depth: number };
  scene?: "campus" | "market" | "clinic" | "healthcare" | "residential" | "workplace" | "worship";
  /** Built shopping-gallery interior (RetailInteriorScene). */
  retailInterior?: boolean;
  /** Built food-venue interior (BukaInteriorScene) and its footprint. */
  foodInterior?: FoodVenueVariant;
  sceneSize?: { width: number; depth: number };
  name: string;
  description: string;
  floorColor: string;
  wallColor: string;
  accentColor: string;
  fixtures: readonly VenueFixture[];
  environment?: VenueEnvironment;
};

/** True while a venue with trading hours is open at this game hour. */
export function isTradingOpen(hour: number, trading: VenueEnvironment["trading"]) {
  if (!trading) return true;
  return hour >= trading.openHour && hour < trading.closeHour;
}

function fixture(
  id: string,
  label: string,
  detail: string,
  kind: VenueFixtureKind,
  x: number,
  z: number,
): VenueFixture {
  return { id, label, detail, kind, position: [x, z] };
}

const venues: Readonly<Record<string, LocationVenueDesign>> = {
  residential: {
    scene: "residential",
    sceneSize: { width: RESIDENTIAL_COMPOUND.cameraWidth, depth: RESIDENTIAL_COMPOUND.cameraDepth },
    name: "Residential compound",
    description: "An open courtyard, water point, drying area and private house fronts.",
    floorColor: WORLD_PALETTE.ground,
    wallColor: WORLD_PALETTE.wall,
    accentColor: WORLD_PALETTE.foliage,
    fixtures: compoundFeatures().map((item) =>
      fixture(item.id, item.label, item.detail, "display", item.x, item.z),
    ),
  },

  "osogbo-central-mosque": {
    scene: "worship",
    name: "Osogbo Central Mosque",
    description: "A prayer hall with rows of mats facing the mihrab, in the Central district.",
    floorColor: "#d9c9a6",
    wallColor: "#f3ead4",
    accentColor: "#1f6f5c",
    fixtures: [
      fixture(
        "prayer-mats",
        "Prayer mats",
        "Kneel on a mat and pray facing the mihrab.",
        "seat",
        0,
        2.5,
      ),
    ],
  },
  "osogbo-grand-mosque": {
    scene: "worship",
    name: "Osogbo Grand Mosque",
    description: "A wide prayer hall with pillared aisles and a gold-trimmed mihrab.",
    floorColor: "#cfc0a0",
    wallColor: "#efe5cc",
    accentColor: "#c9a13b",
    fixtures: [
      fixture(
        "prayer-mats",
        "Prayer mats",
        "Kneel on a mat and pray facing the mihrab.",
        "seat",
        0,
        5,
      ),
    ],
  },
  "oke-fia-community-church": {
    scene: "worship",
    name: "Oke-Fia Community Church",
    description: "A nave with pews on either side of the aisle, facing the altar and cross.",
    floorColor: "#b89a6f",
    wallColor: "#f7f3ea",
    accentColor: "#e8dcc0",
    fixtures: [
      fixture(
        "prayer-aisle",
        "Prayer in the aisle",
        "Stand in the aisle and pray facing the altar.",
        "seat",
        0,
        4,
      ),
    ],
  },

  "student-district": {
    scene: "campus",
    name: "School campus",
    description:
      "A teaching campus with a shared courtyard, classroom, library and administration office.",
    floorColor: WORLD_PALETTE.tileLight,
    wallColor: WORLD_PALETTE.wall,
    accentColor: WORLD_PALETTE.foliage,
    fixtures: [
      fixture(
        "campus-classroom",
        "Classroom",
        "Inspect the teaching space, then browse available courses.",
        "table",
        -2.5,
        0,
      ),
      fixture(
        "campus-library",
        "Campus library",
        "Browse the campus study space.",
        "shelf",
        2.5,
        0,
      ),
      fixture(
        "campus-administration",
        "Administration",
        "Find the existing course and enrolment options.",
        "counter",
        0,
        -2,
      ),
    ],
  },

  "oja-oba": {
    scene: "market",
    sceneSize: { width: 12, depth: 9 },
    name: "Oja-Oba trading hall",
    description:
      "An Osogbo-inspired covered market interior with produce, staple-goods and household trading spaces.",
    floorColor: "#cdbb92",
    wallColor: "#e5d3ad",
    accentColor: "#c77a3b",
    fixtures: [
      fixture(
        "oja-oba-produce-counter",
        "Fresh produce counter",
        "A shaded trading counter for fruit and fresh vegetables.",
        "counter",
        -2.7,
        -0.5,
      ),
      fixture(
        "oja-oba-staples-shelves",
        "Grains and staples shelves",
        "Shelving for grains, beans and everyday dry goods.",
        "shelf",
        2.7,
        -0.5,
      ),
      fixture(
        "oja-oba-household-table",
        "Household goods display",
        "A shared display table for practical household items.",
        "table",
        0,
        0.9,
      ),
      fixture(
        "oja-oba-trader-seats",
        "Trader seating",
        "A small shared resting place beside the market aisle.",
        "seat",
        0,
        -2.1,
      ),
    ],
  },
  "hair-salon-tailor": {
    name: "Osun Fashion & Tailoring Studio",
    description: "A dedicated tailoring workshop with sewing, fabric cutting, garment display and fitting stations.",
    sceneBounds: { width: 11, depth: 8 },
    floorColor: "#c8bba9",
    wallColor: "#f0e5d6",
    accentColor: "#225d57",
    fixtures: [
      { ...fixture("tailoring-reception", "Reception", "Inspect the consultation and collection counter. Orders are not yet supported.", "counter", -3.6, 1.6), tailoringModel: "reception" },
      { ...fixture("tailoring-sewing", "Sewing workstation", "Inspect the sewing machine and worktable.", "table", -3.6, -1.5), tailoringModel: "sewing" },
      { ...fixture("tailoring-fabric", "Fabric shelves", "Inspect stored textiles and fabric rolls.", "shelf", -3.6, -3), tailoringModel: "fabric" },
      { ...fixture("tailoring-cutting", "Cutting table", "Inspect fabric and measuring tools.", "table", 0, -1.6), tailoringModel: "cutting" },
      { ...fixture("tailoring-garments", "Garment rack", "Inspect completed clothing; no purchase or outfit change is performed here.", "shelf", 3.6, -2.7), tailoringModel: "garments" },
      { ...fixture("tailoring-fitting", "Fitting booth", "Inspect the private fitting area and mirror. Alterations are not yet supported.", "counter", 3.6, 0.5), tailoringModel: "fitting" },
    ],
  },
  "town-market": {
    name: "Osun Building Materials Centre",
    description: "A building supplies showroom with hardware, finishing materials, stock handling and a trade counter.",
    sceneBounds: { width: 11, depth: 8 },
    floorColor: "#b8b6ad",
    wallColor: "#e0ded5",
    accentColor: "#b57535",
    fixtures: [
      fixture("produce-stall", "Trade counter", "Ask about the existing venue activities and stock duties; material purchases are not yet supported.", "counter", -3.4, 0.5),
      fixture("market-table", "Paint and tile display", "Inspect samples of finishing materials.", "table", 0, -1.4),
      fixture("market-shelves", "Hardware shelving", "Inspect tools and fittings.", "shelf", 3.4, -1.8),
      fixture("building-stock", "Construction supplies", "Inspect cement and masonry supplies in the stock area.", "display", -3.4, -2.6),
      fixture("plumbing-electrical", "Plumbing and electrical fittings", "Inspect pipes and electrical fittings.", "shelf", 3.4, 1.3),
      fixture("loading-counter", "Order collection counter", "Inspect the collection point; deliveries are not yet supported.", "counter", 0, -3.0),
    ],
  },
  "civic-court": {
    civicService: "civic",
    sceneBounds: { width: 14, depth: 11 },
    name: "Civic service hall",
    description:
      "A public reception hall with clerk counters, waiting seats and a consultation office.",
    floorColor: WORLD_PALETTE.tileLight,
    wallColor: WORLD_PALETTE.wall,
    accentColor: WORLD_PALETTE.foliage,
    fixtures: [
      fixture(
        "public-counter",
        "Public counter",
        "Clerk reception for the fictional town. Use the existing place activities for supported services.",
        "counter",
        -3.2,
        -1.5,
      ),
      fixture(
        "visitor-seats",
        "Visitor seats",
        "Public waiting seats beside the clear central aisle.",
        "seat",
        -3.3,
        2.5,
      ),
      fixture(
        "civic-noticeboard",
        "Notice display",
        "Inspect the public information board. Available activities remain in the place menu.",
        "screen",
        5,
        2.3,
      ),
      fixture(
        "consultation-desk",
        "Consultation desk",
        "A separate desk for private consultations. Inspecting it does not start a service or charge a fee.",
        "table",
        3.8,
        -3.9,
      ),
      fixture(
        "records-cabinet",
        "Staff records",
        "Closed records storage in the staff area; no player records are exposed here.",
        "shelf",
        6.1,
        -4.8,
      ),
    ],
  },
  "community-police": {
    civicService: "fire-rescue",
    sceneBounds: { width: 14, depth: 11 },
    name: "Fire and Rescue Station",
    description:
      "A neighbourhood fire and rescue station with reception, waiting seats, a report desk and a staff briefing office.",
    floorColor: WORLD_PALETTE.sidewalk,
    wallColor: WORLD_PALETTE.wall,
    accentColor: "#b64236",
    fixtures: [
      fixture(
        "front-desk",
        "Front desk",
        "The station's public reception. Existing safety guides, directions and community activities are in the place menu.",
        "counter",
        -3.2,
        -1.5,
      ),
      fixture(
        "rescue-waiting",
        "Waiting seats",
        "Visitor seating off the entrance aisle.",
        "seat",
        -3.3,
        2.5,
      ),
      fixture(
        "report-desk",
        "Incident information desk",
        "Inspect the emergency information desk. Dispatch and incident submission are not available in the current game services.",
        "table",
        3.6,
        1,
      ),
      fixture(
        "briefing-table",
        "Briefing table",
        "A staff briefing office behind the public reception area.",
        "table",
        3.8,
        -3.9,
      ),
      fixture(
        "community-board",
        "Fire safety noticeboard",
        "Fire prevention and emergency preparedness information beside reception.",
        "screen",
        -5.6,
        -3.7,
      ),
    ],
  },
  "cedar-bank": {
    bankInterior: "teller-hall",
    name: "Cedar Bank lobby",
    description:
      "An emerald and timber branch with five screened teller windows, a security vestibule and upstairs customer care.",
    floorColor: "#d5d1c5",
    wallColor: "#e6e1d4",
    accentColor: "#4b806f",
    fixtures: [
      fixture(
        "cedar-teller",
        "Teller counter",
        "Screened teller windows beside the queue. Open bank services for account actions.",
        "counter",
        0,
        -1.6,
      ),
      fixture("cedar-queue", "Queue seats", "Seats beside the service queue.", "seat", -2.8, 0.9),
      fixture(
        "cedar-info",
        "Information screen",
        "A display for branch information.",
        "screen",
        2.8,
        0.8,
      ),
    ],
  },
  "meridian-bank": {
    bankInterior: "digital-lounge",
    name: "Meridian Bank lobby",
    description:
      "A navy and glass branch with six teller windows, staggered customer-care cubicles and a separate exterior ATM gallery.",
    floorColor: "#c8d2d0",
    wallColor: "#e3e9e5",
    accentColor: "#527c9b",
    fixtures: [
      fixture(
        "meridian-service",
        "Service desk",
        "A screened customer-service desk separate from the self-service area.",
        "counter",
        2.5,
        -1.4,
      ),
      fixture(
        "meridian-kiosk",
        "Self-service kiosk",
        "Twin self-service information terminals. Account actions use the existing bank services.",
        "screen",
        -2.5,
        -0.8,
      ),
      fixture("meridian-seating", "Waiting seats", "A small seating area.", "seat", 0, 1.1),
    ],
  },
  "lantern-club": {
    environment: { url: "/models/environments/market-and-bank/lantern-club-nightclub.glb" },
    name: "Lantern Club lounge",
    description: "A warm lounge with a small stage, low tables and a refreshment bar.",
    floorColor: "#453b39",
    wallColor: "#725b50",
    accentColor: "#d18b4d",
    fixtures: [
      fixture(
        "club-bar",
        "Refreshment bar",
        "The lounge's service counter.",
        "counter",
        -2.6,
        -1.2,
      ),
      fixture("club-stage", "Small stage", "A raised performance corner.", "display", 2.5, -1.4),
      fixture("club-tables", "Lounge tables", "Shared tables for visitors.", "table", 0, 1),
    ],
  },
  "community-clinic": {
    scene: "clinic",
    name: "Community clinic",
    description: "A clean reception and care area with clear visitor seating.",
    floorColor: "#d0ded8",
    wallColor: "#e7efeb",
    accentColor: "#568d79",
    fixtures: [
      fixture(
        "clinic-reception",
        "Reception",
        "The clinic's information counter.",
        "counter",
        -2.7,
        -1.2,
      ),
      fixture("clinic-care", "Care station", "A simple treatment station.", "display", 2.5, -1.2),
      fixture("clinic-seats", "Waiting seats", "Visitor seating near reception.", "seat", 0, 1),
    ],
  },
  "transit-park": {
    transportPark: true,
    sceneBounds: { width: 12, depth: 9 },
    name: "Transit concourse",
    description: "A practical transit waiting area beside route information and ticketing.",
    floorColor: "#c9c7bc",
    wallColor: "#dfded5",
    accentColor: "#58818a",
    fixtures: [
      fixture(
        "transit-bench",
        "Platform bench",
        "A long shared waiting bench.",
        "bench",
        -2.7,
        0.8,
      ),
      fixture(
        "transit-board",
        "Route board",
        "A display for route information.",
        "screen",
        0,
        -1.5,
      ),
      fixture(
        "transit-counter",
        "Ticket counter",
        "A compact passenger service counter.",
        "counter",
        2.7,
        0.8,
      ),
    ],
  },
  "osun-mall": {
    retailInterior: true,
    sceneBounds: { width: 16, depth: 14 },
    name: "Osun Mall shopping gallery",
    description:
      "A shopping gallery opening into supermarket aisles, with a clear central walkway and checkout area. Display packs are scenery; the shop catalogue confirms actual offers.",
    floorColor: WORLD_PALETTE.tileLight,
    wallColor: WORLD_PALETTE.wall,
    accentColor: WORLD_PALETTE.foliage,
    fixtures: [
      fixture(
        "mall-display",
        "Featured display",
        "Inspect the gallery display. Products and prices are confirmed in the existing shop catalogue.",
        "display",
        -4.6,
        0,
      ),
      fixture(
        "mall-shelves",
        "Shop shelves",
        "Supermarket shelving with a clear aisle in front. Display packs do not represent stock quantities.",
        "shelf",
        4,
        -4.5,
      ),
      fixture(
        "mall-essentials",
        "Essentials aisle",
        "Everyday-goods display shelving. Browse the catalogue to check current availability.",
        "shelf",
        4,
        -1.3,
      ),
      fixture(
        "mall-gallery-shop",
        "Gallery shop display",
        "A separate shopfront display beside the public gallery. It does not create another purchasable shop.",
        "display",
        -4.6,
        -4.5,
      ),
      fixture(
        "mall-seats",
        "Gallery seats",
        "Seating beside the entrance, outside the central walkway.",
        "seat",
        -4.6,
        4.5,
      ),
      fixture(
        "mall-checkout",
        "Checkout counter",
        "Use Browse shop catalogue for real offers. Purchases and payment stay in the existing server-checked shop flow.",
        "counter",
        4,
        3.3,
      ),
    ],
  },
  stadium: {
    name: "Osogbo Township Stadium",
    description:
      "A terracotta and timber stadium with a football pitch, athletics track, covered grandstand and changing rooms.",
    floorColor: "#b7a183",
    wallColor: "#e8cda8",
    accentColor: "#28644e",
    fixtures: [
      fixture(
        "stadium-pitch",
        "Football pitch",
        "The football field inside the six-lane track.",
        "display",
        0,
        1,
      ),
      fixture(
        "stadium-stands",
        "Grandstand",
        "Covered spectator seating reached by stairs.",
        "seat",
        -2.7,
        -1.8,
      ),
      fixture(
        "stadium-tunnel",
        "Players’ tunnel",
        "The passage linking the changing rooms and pitch.",
        "display",
        2.7,
        -1.8,
      ),
    ],
  },
  "sports-ground": {
    name: "Sports pavilion",
    description: "A small pavilion opening onto a marked practice area.",
    floorColor: "#8da17c",
    wallColor: "#d4ddc9",
    accentColor: "#718d58",
    fixtures: [
      fixture(
        "sports-bench",
        "Team bench",
        "A shared bench at the edge of the field.",
        "bench",
        -2.7,
        0.8,
      ),
      fixture("sports-board", "Score display", "A simple field-side display.", "screen", 0, -1.5),
      fixture(
        "sports-equipment",
        "Equipment rack",
        "A rack for shared sports equipment.",
        "shelf",
        2.7,
        0.7,
      ),
    ],
  },
  "riverside-food-court": {
    foodInterior: "courtyard",
    sceneSize: {
      width: FOOD_VENUE_LAYOUTS.courtyard.width,
      depth: FOOD_VENUE_LAYOUTS.courtyard.depth,
    },
    name: "Riverside food court",
    description: "An open-sided dining room with vendor counters and shared tables.",
    floorColor: "#c7b99c",
    wallColor: "#e3d8c2",
    accentColor: "#bd7b48",
    fixtures: [
      fixture(
        "riverside-counter",
        "Vendor counter",
        "A food service counter.",
        "counter",
        -2.7,
        -1.3,
      ),
      fixture(
        "riverside-tables",
        "Shared tables",
        "Tables in the centre of the food court.",
        "table",
        0,
        0.8,
      ),
      fixture(
        "riverside-planter",
        "Courtyard planter",
        "A planted edge beside the open side.",
        "planter",
        2.8,
        -0.6,
      ),
    ],
  },
  [veterinaryClinic.slug]: {
    name: veterinaryClinic.name,
    description: veterinaryClinic.description,
    floorColor: "#cdd9d0",
    wallColor: "#e7eee8",
    accentColor: "#3f7961",
    fixtures: [
      fixture(
        "vet-reception",
        "Reception",
        "The clinic’s arrival and check-in area.",
        "counter",
        0,
        -2,
      ),
      fixture(
        "vet-waiting",
        "Waiting area",
        "A seating area for visitors and their pets.",
        "bench",
        -2.5,
        1.2,
      ),
      fixture(
        "vet-exam",
        "Examination room",
        "A room for veterinary consultations.",
        "display",
        2.5,
        0,
      ),
    ],
  },
  [specialistHospital.slug]: {
    scene: "healthcare",
    sceneSize: { width: hospital.width, depth: hospital.depth },
    name: specialistHospital.name,
    description:
      "A two-storey hospital with emergency care, diagnostics, wards and consultation rooms.",
    floorColor: "#d3c4ac",
    wallColor: "#ddc9a9",
    accentColor: "#76a5aa",
    fixtures: [...hospitalRooms[0], ...hospitalRooms[1]].map((room) =>
      fixture(room.id, room.label, hospitalRoomNotes[room.use], "display", ...room.point),
    ),
  },
  "harvest-tech-hub": {
    scene: "workplace",
    sceneSize: { width: WORKPLACE_LAYOUT.cameraWidth, depth: WORKPLACE_LAYOUT.cameraDepth },
    name: "Harvest Tech Hub",
    description:
      "A shared workplace with reception, computer workstations, a training area and equipment storage.",
    floorColor: WORLD_PALETTE.tileLight,
    wallColor: WORLD_PALETTE.linen,
    accentColor: WORLD_PALETTE.foliage,
    fixtures: [
      {
        ...fixture(
          "tech-worktable",
          "Worktable",
          "Shared computer workstations. Open Jobs & shifts for actual work options.",
          "table",
          -2.9,
          0.3,
        ),
        workplaceFeature: "workstations",
      },
      {
        ...fixture(
          "tech-screen",
          "Presentation screen",
          "The training presentation area. Course enrolment and progress stay in the existing education flow.",
          "screen",
          0,
          -4.8,
        ),
        workplaceFeature: "presentation",
      },
      {
        ...fixture(
          "tech-shelf",
          "Equipment shelf",
          "Equipment storage for the workspace. Inspecting it does not grant inventory items.",
          "shelf",
          5.4,
          0.4,
        ),
        workplaceFeature: "equipment",
      },
      {
        ...fixture(
          "tech-reception",
          "Reception desk",
          "The workplace reception point. Browse current opportunities through Jobs & shifts.",
          "counter",
          2.9,
          3.4,
        ),
        workplaceFeature: "reception",
      },
      {
        ...fixture(
          "tech-training-table",
          "Training table",
          "Shared training seats beside the presentation area. Open Courses for configured learning activities.",
          "table",
          2.9,
          -2.6,
        ),
        workplaceFeature: "training",
      },
    ],
  },
  "old-town-library": {
    name: "Old Town Library",
    description: "A quiet reading room with book stacks, a help desk and study seats.",
    floorColor: "#bcae91",
    wallColor: "#e1d6be",
    accentColor: "#7b6149",
    fixtures: [
      fixture(
        "library-stacks",
        "Book stacks",
        "Shelves along the reading room.",
        "shelf",
        -2.7,
        -0.4,
      ),
      fixture("library-desk", "Library desk", "A reader help desk.", "counter", 2.7, -1),
      fixture("library-table", "Study table", "A shared reading table.", "table", 0, 1),
    ],
  },
  "garden-chapel": {
    name: "Garden chapel courtyard",
    description: "A quiet courtyard with a small gathering area and planted edges.",
    floorColor: "#c8c3aa",
    wallColor: "#e7e2d0",
    accentColor: "#8a9b70",
    fixtures: [
      fixture(
        "chapel-seats",
        "Gathering seats",
        "Seats arranged for a community gathering.",
        "seat",
        -2.7,
        0.5,
      ),
      fixture(
        "chapel-lectern",
        "Reading stand",
        "A simple stand at the front.",
        "display",
        0,
        -1.4,
      ),
      fixture(
        "chapel-garden",
        "Garden planter",
        "A planted corner of the courtyard.",
        "planter",
        2.8,
        0.6,
      ),
    ],
  },
  "fish-market": {
    name: "Fish market hall",
    description: "A wash-down market hall with vendor counters and display tables.",
    floorColor: "#bac5c1",
    wallColor: "#dce3df",
    accentColor: "#648b91",
    environment: {
      url: "/models/environments/market-and-bank/fish-market-bay.glb",
      trading: { openHour: 7, closeHour: 19 },
    },
    fixtures: [
      fixture("fish-counter", "Vendor counter", "A market service counter.", "counter", -2.7, -1.2),
      fixture("fish-display", "Display table", "A washable display surface.", "table", 0, 0.7),
      fixture("fish-shelves", "Storage rack", "A rack for market supplies.", "shelf", 2.7, -0.5),
    ],
  },
  "lagoon-hotel": {
    name: "Lagoon Hotel lobby",
    description: "A relaxed lobby with a reception desk and a small seating area.",
    floorColor: "#b8c5bd",
    wallColor: "#e0e6dc",
    accentColor: "#568a7a",
    fixtures: [
      fixture("hotel-reception", "Reception desk", "The lobby's front desk.", "counter", 0, -1.5),
      fixture(
        "hotel-seating",
        "Lounge seats",
        "A small waiting and lounge area.",
        "seat",
        -2.7,
        0.8,
      ),
      fixture(
        "hotel-planter",
        "Lobby planter",
        "A planted accent beside the seating.",
        "planter",
        2.8,
        0.7,
      ),
    ],
  },
  "cinema-star": {
    name: "Cinema Star",
    description: "A compact screening room with a clear screen and tiered seating.",
    floorColor: "#393941",
    wallColor: "#554d5a",
    accentColor: "#b27a53",
    fixtures: [
      fixture("cinema-screen", "Screen", "The front screen of the room.", "screen", 0, -1.8),
      fixture("cinema-seats", "Screening seats", "Seats facing the screen.", "seat", -2.7, 0.8),
      fixture(
        "cinema-aisle",
        "Aisle marker",
        "A low marker beside the central aisle.",
        "display",
        2.7,
        0.7,
      ),
    ],
  },
  "fuel-and-go": {
    name: "Fuel and Go service bay",
    description: "A compact forecourt office with a service counter and route board.",
    floorColor: "#c8c8be",
    wallColor: "#e1e0d7",
    accentColor: "#b67843",
    environment: { url: "/models/environments/fuel-station/filling-station-forecourt.glb" },
    fixtures: [
      fixture("fuel-counter", "Service counter", "The forecourt office desk.", "counter", -2.7, -1),
      fixture("fuel-pump", "Pump island", "A model of the forecourt pump.", "display", 0, 0.7),
      fixture("fuel-board", "Travel board", "A notice display for travellers.", "screen", 2.7, -1),
    ],
  },
  "car-dealership": {
    name: "PrimeRide showroom",
    description:
      "A fictional car dealership with standard and exotic vehicles. It is not a real business.",
    floorColor: "#3a414d",
    wallColor: "#dce1e8",
    accentColor: "#f2b21c",
    fixtures: [
      fixture(
        "showroom-desk",
        "Sales desk",
        "The dealership's sales counter.",
        "counter",
        -2.7,
        -1,
      ),
      fixture(
        "showroom-car",
        "Display car",
        "A display vehicle on the showroom floor.",
        "display",
        0,
        0.7,
      ),
      fixture(
        "showroom-board",
        "Price board",
        "A screen showing the week's vehicle offers.",
        "screen",
        2.7,
        -1,
      ),
    ],
  },
  "youth-arts-centre": {
    name: "Youth Arts Centre studio",
    description: "A bright community studio with shared worktables and a gallery wall.",
    floorColor: "#d8cdbb",
    wallColor: "#eee4d3",
    accentColor: "#bd7359",
    fixtures: [
      fixture(
        "arts-worktable",
        "Studio worktable",
        "A shared creative workspace.",
        "table",
        -2.7,
        0.8,
      ),
      fixture(
        "arts-gallery",
        "Gallery display",
        "A wall display for local work.",
        "display",
        0,
        -1.6,
      ),
      fixture(
        "arts-supply",
        "Supply shelf",
        "A shelf for shared studio materials.",
        "shelf",
        2.7,
        0.7,
      ),
    ],
  },
  "post-office": {
    name: "Post office lobby",
    description: "A neighbourhood post office with a counter and a public notice area.",
    floorColor: "#d2cfc0",
    wallColor: "#e8e4d7",
    accentColor: "#a76d4b",
    fixtures: [
      fixture(
        "post-counter",
        "Postal counter",
        "The main counter for visitors.",
        "counter",
        -2.7,
        -1.1,
      ),
      fixture("post-box", "Mail drop", "A collection point beside the counter.", "display", 0, 0.7),
      fixture("post-seats", "Waiting bench", "A short waiting bench.", "bench", 2.7, 0.8),
    ],
  },
  "mosque-square": {
    name: "Mosque Square courtyard",
    description: "An open courtyard with shaded seating and a planted edge.",
    floorColor: "#c8c4ae",
    wallColor: "#e4e0d0",
    accentColor: "#829477",
    fixtures: [
      fixture("mosque-seating", "Courtyard seating", "A shaded place to sit.", "bench", -2.7, 0.8),
      fixture(
        "mosque-planter",
        "Garden edge",
        "A low planted courtyard border.",
        "planter",
        2.7,
        0.8,
      ),
      fixture(
        "mosque-information",
        "Community information",
        "A simple visitor information stand.",
        "display",
        0,
        -1.4,
      ),
    ],
  },
  "east-transit-terminal": {
    name: "East Transit Terminal",
    description:
      "A timber terminal with sheltered minibus bays, a ticketing hall and a dispatch window.",
    floorColor: "#e5d5b8",
    wallColor: "#ece2cf",
    accentColor: "#326354",
    fixtures: [
      fixture(
        "terminal-counter",
        "Passenger desk",
        "A help point for travellers.",
        "counter",
        -2.7,
        -1,
      ),
      fixture(
        "terminal-board",
        "Route board",
        "Departures and route information.",
        "screen",
        0,
        -1.5,
      ),
      fixture(
        "terminal-bench",
        "Platform seating",
        "Sheltered seating beside the concourse.",
        "bench",
        2.7,
        0.8,
      ),
    ],
  },
  "neighborhood-play-park": {
    name: "Pulse Play Park",
    description:
      "An outdoor recreation park with timber play towers, a splash pad, football pitch and a snack pavilion.",
    floorColor: "#91a47e",
    wallColor: "#d7e0cb",
    accentColor: "#5b8154",
    fixtures: [
      fixture(
        "play-park-seats",
        "Park seating",
        "A place for visitors to rest.",
        "bench",
        -2.7,
        0.8,
      ),
      fixture(
        "play-park-feature",
        "Play area",
        "A small shared recreation area.",
        "display",
        0,
        -1.3,
      ),
      fixture(
        "play-park-garden",
        "Garden edge",
        "Planting along the park boundary.",
        "planter",
        2.7,
        0.7,
      ),
    ],
  },
};

const fallbackVenue: LocationVenueDesign = {
  name: "Neighbourhood space",
  description: "A welcoming local space with a shared table, a service point and visitor seating.",
  floorColor: "#cbbd9e",
  wallColor: "#e6dece",
  accentColor: "#8b8067",
  fixtures: [
    fixture("shared-table", "Shared table", "A central place to gather.", "table", 0, 0.8),
    fixture(
      "local-counter",
      "Local counter",
      "A simple neighborhood service point.",
      "counter",
      -2.7,
      -1,
    ),
    fixture("visitor-seat", "Visitor seating", "A place to pause.", "seat", 2.7, 0.7),
  ],
};

export function getLocationVenueDesign(slug: string, locationName: string): LocationVenueDesign {
  const design = venues[slug] ?? fallbackVenue;
  return design === fallbackVenue ? { ...fallbackVenue, name: locationName } : design;
}

export function hasLocationVenueDesign(slug: string) {
  return Object.hasOwn(venues, slug);
}

/**
 * A null shop slug marks a sub-building stall without its own enterable interior.
 * Undefined keeps the legacy district-wide venue behaviour for existing locations.
 */
export function hasBuildingVenueInterior(locationSlug: string, shopSlug?: string | null) {
  return shopSlug !== null && hasLocationVenueDesign(locationSlug);
}

/** Mount a venue only when the character query confirms the server-saved location. */
export function hasAuthoritativeLocationArrival(
  currentLocationId: string | null | undefined,
  destinationLocationId: string | null | undefined,
) {
  return (
    typeof currentLocationId === "string" &&
    currentLocationId.length > 0 &&
    currentLocationId === destinationLocationId
  );
}

/** Interior for the existing neighborhood Buka zone, not a fabricated server location. */
export const BUKA_VENUE_DESIGN: LocationVenueDesign = {
  name: "Buka dining room",
  description:
    "A local canteen with a hot-food serving line, shared bench tables and a wash point.",
  foodInterior: "buka",
  sceneSize: { width: FOOD_VENUE_LAYOUTS.buka.width, depth: FOOD_VENUE_LAYOUTS.buka.depth },
  floorColor: WORLD_PALETTE.ground,
  wallColor: WORLD_PALETTE.wall,
  accentColor: WORLD_PALETTE.clay,
  fixtures: [
    fixture(
      "buka-serving-counter",
      "Serving counter",
      "Covered cooking pots beside the service counter. Browse the current local catalogue for availability.",
      "counter",
      0,
      -2.6,
    ),
    fixture(
      "buka-shared-table",
      "Shared dining table",
      "A shared table with bench seating. Eating uses food already in your bag.",
      "table",
      0,
      1.2,
    ),
    fixture(
      "buka-wash-point",
      "Wash point",
      "The canteen hand-wash area. Inspecting this feature does not change needs.",
      "display",
      -4.2,
      0.5,
    ),
  ],
};
