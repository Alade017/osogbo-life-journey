import { bukaLocation } from "@/game/buka-compound";
import { eleganceTechHub } from "@/game/elegance-tech-hub";
import { osunMallLocation } from "@/lib/osun-mall-location";
import { MALL_LEVELS, mallStops } from "@/game/osun-mall-complex";
import { artCraftGallery, galleryExhibits } from "@/game/art-craft-gallery";
import { uniosunCampus, campusStops } from "@/game/uniosun-campus";
import { civicHq, hqStops, municipalServices } from "@/game/oke-baale-hq";
import { showroomDestinations } from "@/data/showroom-destinations";
import { ELECTRONICS_WORLD_SLUG, showroomStops } from "@/game/electronics-world";
import { ATAOJA_STATION_LANDMARK, ATAOJA_STATION_NAME, ataojaStops } from "@/game/ataoja-station";
import { SALON_TAILOR_SLUG, SALON_TAILOR_NAME, salonTailorStops } from "@/game/salon-tailor";
import { BEAUTY_SPA_ID, BEAUTY_SPA_NAME } from "@/game/beauty-spa";
import {
  HARDWARE_DEPOT_NAME,
  HARDWARE_DEPOT_SLUG,
  hardwareDepot,
  hardwareDepotStops,
} from "@/game/hardware-depot";
import { ELECTRONICS_DEPOT_NAME, ELECTRONICS_DEPOT_SLUG } from "@/game/electronics-depot";
import { DRINKS_DEPOT_SLUG, drinksDepot } from "@/game/drinks-depot";
import { FABRIC_MILL_SLUG } from "@/game/fabric-mill";
import { hospital, hospitalRoomNotes, hospitalRooms } from "@/game/specialist-hospital";
import { osunHighCourt } from "@/lib/osun-high-court-location";
import { RIVERSIDE_FOOD_COURT_SLUG, riversideCounters } from "@/game/riverside-food-court";
import {
  COMMUNITY_EVENT_CENTRE_SLUG,
  centre,
  centrePerformanceSeats,
} from "@/game/community-event-centre";
import { specialistHospital } from "@/lib/specialist-hospital-location";
import { veterinaryClinic } from "@/lib/veterinary-clinic-location";
import { RESIDENTIAL_COMPOUND, compoundFeatures } from "@/game/residential-compound";
import type { BankInteriorVariant } from "@/game/bank-interiors";
import { WORLD_PALETTE } from "@/components/3d/world-theme";
import { WORKPLACE_LAYOUT, type WorkplaceFeature } from "@/game/workplace-layout";
import { FOOD_VENUE_LAYOUTS, type FoodVenueVariant } from "@/game/food-venue-layout";
export type VenueFixtureKind =
  "counter" | "table" | "bench" | "shelf" | "screen" | "display" | "planter" | "seat";

export type VenueFixture = {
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
  civicService?: "police" | "civic";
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
  [artCraftGallery.slug]: {
    name: artCraftGallery.name,
    description: artCraftGallery.description,
    floorColor: "#bd986e",
    wallColor: "#e6d2ae",
    accentColor: "#29415e",
    fixtures: galleryExhibits.exhibition.map(({ id, title, note, point }) =>
      fixture(id, title, note, "display", ...point),
    ),
  },
  [civicHq.slug]: {
    name: civicHq.name,
    description:
      "A municipal compound with a civic registry, service counters, and a first-floor council chamber.",
    floorColor: "#cb9371",
    wallColor: "#e7cfaa",
    accentColor: "#306350",
    fixtures: hqStops.registry.map(({ id, label, point }) =>
      fixture(
        id,
        label,
        municipalServices[id]?.instruction ?? label,
        id === "archive" ? "shelf" : "counter",
        ...point,
      ),
    ),
  },
  [ELECTRONICS_WORLD_SLUG]: {
    name: showroomDestinations[ELECTRONICS_WORLD_SLUG].name,
    description: showroomDestinations[ELECTRONICS_WORLD_SLUG].description,
    floorColor: "#c9ced3",
    wallColor: "#e7ebef",
    accentColor: "#233753",
    fixtures: showroomStops.showroom.map(({ id, label, detail, point: [x, z] }) =>
      fixture(id, label, detail, id === "checkout" ? "counter" : "display", x, z),
    ),
  },
  [ATAOJA_STATION_LANDMARK]: {
    name: ATAOJA_STATION_NAME,
    description:
      "A precinct with covered patrol bays, a public charge office and a staff investigations wing.",
    floorColor: "#adb9c3",
    wallColor: "#cfd5d5",
    accentColor: "#20304e",
    fixtures: ataojaStops.intake.map(({ id, label, detail, point: [x, z] }) =>
      fixture(id, label, detail, "display", x, z),
    ),
  },
  [SALON_TAILOR_SLUG]: {
    name: SALON_TAILOR_NAME,
    description:
      "A shared reception, window-side salon and open tailoring workshop with a timber fitting area.",
    floorColor: "#b8b4ac",
    wallColor: "#ddd5c6",
    accentColor: "#30363e",
    fixtures: salonTailorStops.studio.map(({ id, label, detail, point: [x, z] }) =>
      fixture(id, label, detail, "display", x, z),
    ),
  },
  [BEAUTY_SPA_ID]: {
    name: BEAUTY_SPA_NAME,
    description: "A walk-in salon with a garden entrance and private treatment rooms.",
    floorColor: "#dbd3c2",
    wallColor: "#ded3c0",
    accentColor: "#738578",
    fixtures: [
      fixture(
        "reception",
        "Reception",
        "Choose a hairstyle or explore the rooms.",
        "counter",
        -5.5,
        -3.7,
      ),
      fixture(
        "styling",
        "Hair styling",
        "Mirrors, styling chairs and shampoo stations.",
        "seat",
        -6.8,
        -9.9,
      ),
      fixture(
        "spa",
        "Private spa",
        "Treatment rooms, cedar sauna and restroom.",
        "display",
        6.5,
        -13,
      ),
    ],
  },
  [HARDWARE_DEPOT_SLUG]: {
    name: HARDWARE_DEPOT_NAME,
    description: "Household goods, hardware and a covered timber and plumbing pickup yard.",
    floorColor: "#c5c3b8",
    wallColor: "#dcdad0",
    accentColor: "#b4945c",
    fixtures: [
      fixture(
        "orders",
        hardwareDepotStops.showroom[0]!.label,
        hardwareDepotStops.showroom[0]!.detail,
        "counter",
        hardwareDepot.checkout.x,
        hardwareDepot.checkout.z,
      ),
    ],
  },
  [ELECTRONICS_DEPOT_SLUG]: {
    name: ELECTRONICS_DEPOT_NAME,
    description: "Wholesale warehouse for appliances, solar equipment and dispatch.",
    floorColor: "#b9b9ae",
    wallColor: "#aaa99f",
    accentColor: "#46617a",
    fixtures: [
      fixture("orders", "Trade counter", "Browse current supplier stock.", "counter", -6.25, -2.6),
      fixture(
        "racks",
        "Pallet racks",
        "Packaged appliances and solar equipment.",
        "shelf",
        -10,
        -8.7,
      ),
      fixture(
        "staging",
        "Bulk staging",
        "Orders are staged for the covered loading dock.",
        "display",
        5.4,
        -13.5,
      ),
    ],
  },
  [DRINKS_DEPOT_SLUG]: {
    name: "Oja-Oba Drinks Depot",
    description:
      "Wholesale drinks and snacks with crate aisles, cold storage and covered dispatch.",
    floorColor: "#c8c9c1",
    wallColor: "#e4e1d6",
    accentColor: "#283a4a",
    fixtures: [
      fixture(
        "orders",
        "Wholesale counter",
        "Check current bulk stock for your stall.",
        "counter",
        drinksDepot.counter.x,
        drinksDepot.counter.z,
      ),
      fixture(
        "cold-room",
        "Cold room",
        "Glass-fronted refrigerators store chilled drinks.",
        "shelf",
        3.45,
        -16,
      ),
      fixture(
        "dispatch",
        "Dispatch staging",
        "Bulk orders are staged near the loading bay.",
        "display",
        11,
        -11,
      ),
    ],
  },
  [FABRIC_MILL_SLUG]: {
    name: "Oja-Oba Fabric Mill",
    description:
      "Wholesale Adire and Ankara showroom with a cutting floor and covered dispatch bay.",
    floorColor: "#c7c4b8",
    wallColor: "#e6dfd2",
    accentColor: "#25486a",
    fixtures: [
      fixture("orders", "Trade counter", "Browse the mill’s bulk stock.", "counter", 0, -5),
      fixture(
        "folding",
        "Cutting and folding",
        "Cloth is measured and folded for orders.",
        "table",
        6.5,
        -5,
      ),
      fixture(
        "packing",
        "Packing station",
        "Packed fabric moves to the covered loading bay.",
        "table",
        7.5,
        -13,
      ),
    ],
  },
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
      fixture(
        "ablution-basin",
        "Ablution basin",
        "Wash hands and feet before prayer at the basin by the entrance.",
        "display",
        -2.9,
        1.4,
      ),
      fixture(
        "shoe-bench",
        "Shoe bench",
        "Leave your shoes on the bench before stepping onto the mats.",
        "bench",
        2.9,
        1.4,
      ),
      fixture(
        "donation-box",
        "Donation box",
        "A box for almsgiving beside the door.",
        "display",
        0,
        -1.6,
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

  [uniosunCampus.slug]: {
    scene: "campus",
    name: uniosunCampus.name,
    description: uniosunCampus.description,
    floorColor: WORLD_PALETTE.tileLight,
    wallColor: WORLD_PALETTE.wall,
    accentColor: WORLD_PALETTE.foliage,
    fixtures: campusStops.senateGround.map(({ id, name, detail, point }) =>
      fixture(id, name, detail, "counter", ...point),
    ),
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
  [osunHighCourt.slug]: {
    civicService: "civic",
    sceneBounds: { width: 14, depth: 11 },
    name: osunHighCourt.name,
    description: osunHighCourt.description,
    floorColor: WORLD_PALETTE.tileLight,
    wallColor: WORLD_PALETTE.wall,
    accentColor: WORLD_PALETTE.foliage,
    fixtures: [
      fixture(
        "public-counter",
        "Public registry",
        "Visit the registry desk for in-game court activities and visitor information.",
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
    civicService: "police",
    sceneBounds: { width: 14, depth: 11 },
    name: "Fire and Rescue Station",
    description:
      "The state fire and rescue headquarters has a public reception, four appliance bays, a watchroom, and a training tower.",
    floorColor: WORLD_PALETTE.sidewalk,
    wallColor: WORLD_PALETTE.wall,
    accentColor: "#a9342c",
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
        "police-waiting",
        "Waiting seats",
        "Visitor seating off the entrance aisle.",
        "seat",
        -3.3,
        2.5,
      ),
      fixture(
        "report-desk",
        "Report desk",
        "Inspect the report-writing area. Case submission is not available in the current game services.",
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
        "Community board",
        "Local notices and game safety information beside reception.",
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
    sceneSize: { width: 44, depth: 36 },
    name: "Osun Life Community Health Clinic & Maternity Centre",
    description:
      "A single-storey community clinic with triage, consultations, emergency care, diagnostics, pharmacy, maternity and patient observation.",
    floorColor: "#d8d6cd",
    wallColor: "#e7d8bc",
    accentColor: "#568d79",
    fixtures: [
      fixture(
        "clinic-triage-records",
        "Triage & records desk",
        "Initial assessment and patient records beside the public entrance.",
        "counter",
        -18,
        13,
      ),
      fixture(
        "clinic-reception",
        "Patient reception",
        "The main information and visit check-in counter.",
        "counter",
        -10,
        13,
      ),
      fixture(
        "clinic-waiting-seats",
        "Patient waiting seats",
        "Public waiting seating with a clear route to the main corridor.",
        "seat",
        -17,
        0.5,
      ),
      fixture(
        "clinic-consultation-1",
        "Doctor's consultation room 1",
        "Private consultation desk and examination couch.",
        "table",
        -18,
        -13,
      ),
      fixture(
        "clinic-consultation-2",
        "Doctor's consultation room 2",
        "Second private consultation room.",
        "table",
        -10,
        -13,
      ),
      fixture(
        "clinic-emergency-bed",
        "Emergency treatment bed",
        "Treatment bed in the emergency room beside the ambulance approach.",
        "display",
        -2,
        -13,
      ),
      fixture(
        "clinic-nurses-station",
        "Nurses' station",
        "Central nursing counter serving the consultation and observation areas.",
        "counter",
        7,
        -13,
      ),
      fixture(
        "clinic-lab-bench",
        "Laboratory bench",
        "Diagnostic bench and laboratory equipment.",
        "table",
        17,
        -13,
      ),
      fixture(
        "clinic-observation-beds",
        "Patient observation beds",
        "Observation beds with space for staff access and privacy screens.",
        "display",
        12,
        -0.7,
      ),
      fixture(
        "clinic-pharmacy",
        "Pharmacy dispensary",
        "Dispensary counter and medicine shelving. No unsupported medicine sale is simulated.",
        "shelf",
        -2,
        13,
      ),
      fixture(
        "clinic-maternity-beds",
        "Maternity observation beds",
        "Screened maternity and observation beds.",
        "display",
        10,
        13,
      ),
      fixture(
        "clinic-diagnostics-desk",
        "Diagnostics & staff desk",
        "Staff workstation and diagnostic support area.",
        "table",
        18,
        13,
      ),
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
  [osunMallLocation.slug]: {
    name: "Osun Mall",
    description: osunMallLocation.description,
    floorColor: WORLD_PALETTE.tileLight,
    wallColor: WORLD_PALETTE.wall,
    accentColor: WORLD_PALETTE.foliage,
    fixtures: mallStops.map(({ id, label, level, point: [x, z] }) =>
      fixture(id, label, MALL_LEVELS[level].name, "display", x, z),
    ),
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
  [RIVERSIDE_FOOD_COURT_SLUG]: {
    name: "Riverside Food Court",
    description:
      "A navy steel-and-glass pavilion with a waterfront promenade and communal dining hall.",
    floorColor: "#b7b6ac",
    wallColor: "#e6e4d9",
    accentColor: "#25374e",
    fixtures: [
      ...riversideCounters.map(({ id, label, x, z }) =>
        fixture(
          id,
          label,
          "Walk up to the counter to see the court’s available meals.",
          "counter",
          x,
          z,
        ),
      ),
      fixture(
        "communal",
        "Communal tables",
        "Shared tables and window booths in the dining hall.",
        "table",
        -7.1,
        -4.9,
      ),
      fixture(
        "terrace",
        "Waterfront terrace",
        "Shaded seating beside the boardwalk.",
        "table",
        5.3,
        5.4,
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
  [eleganceTechHub.slug]: {
    scene: "workplace",
    sceneSize: { width: WORKPLACE_LAYOUT.cameraWidth, depth: WORKPLACE_LAYOUT.cameraDepth },
    name: eleganceTechHub.name,
    description: eleganceTechHub.description,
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
    name: "PrimeRide",
    description:
      "A vehicle showroom with sales desks, service bays, finance suites and a parts mezzanine.",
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
  [COMMUNITY_EVENT_CENTRE_SLUG]: {
    name: "Community Event Centre",
    description:
      "A glazed event centre with a performance room, banquet hall, and upstairs lounge terrace.",
    floorColor: "#eee1cd",
    wallColor: "#d9cabc",
    accentColor: "#465795",
    fixtures: [
      fixture(
        "check-in",
        "Check-in desk",
        "Find venue activities and services.",
        "counter",
        centre.desk.x,
        centre.desk.z,
      ),
      fixture(
        "seating",
        "Performance seating",
        "Seats face the violet-lit stage.",
        "seat",
        centrePerformanceSeats[0]!.x,
        centrePerformanceSeats[0]!.z,
      ),
      fixture(
        "stage-view",
        "Stage viewing area",
        "A public viewing area in front of the stage.",
        "display",
        centre.stage.x,
        centre.stage.z,
      ),
      fixture(
        "dance-floor",
        "Banquet dance floor",
        "Round tables surround the open dance floor.",
        "display",
        centre.danceFloor.x,
        centre.danceFloor.z,
      ),
      fixture(
        "terrace",
        "Upper lounge and terrace",
        "The foyer staircase leads to lounge seating and the glass-railed terrace.",
        "display",
        8.5,
        1.5,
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
  "freedom-park": {
    name: "Freedom Park",
    description:
      "An outdoor recreation park with timber play towers, a splash pad and a snack pavilion.",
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
  if (slug === bukaLocation.id)
    return {
      ...BUKA_VENUE_DESIGN,
      name: bukaLocation.name,
      description: "A timber-and-glass courtyard restaurant with a buffet hall and suya patio.",
    };
  const design = venues[slug] ?? fallbackVenue;
  return design === fallbackVenue ? { ...fallbackVenue, name: locationName } : design;
}

export function hasLocationVenueDesign(slug: string) {
  return slug === bukaLocation.id || Object.hasOwn(venues, slug);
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
