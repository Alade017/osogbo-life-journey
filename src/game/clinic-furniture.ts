/**
 * Hospital furniture on the clinic's fixtures: where each model sits, how big it is in layout
 * metres, and the floor it blocks. Pure data, so the walking rules and the 3D scene share it.
 */

/** Pure type import, so this module has no runtime dependency on the layout. */
import type { ClinicRect } from "./community-clinic-layout";

/** The hospital models are at real size; the stylised clinic reads better at this scale. */
export const FURNITURE_SCALE = 1.5;

const MODEL_DIR = "/models/clinic-furniture";

type Bounds = { x: readonly [number, number]; z: readonly [number, number] };

/** Each model piece: its GLB, the named node inside it, and its measured footprint (metres, at scale 1). */
export const CLINIC_FURNITURE_MODELS = {
  bed: {
    url: `${MODEL_DIR}/hospital_bed_and_overbed_table.glb`,
    node: "Hospital_Patient_Bed",
    bounds: { x: [-1.03, -0.01], z: [-1.01, 1.01] },
  },
  overbedTable: {
    url: `${MODEL_DIR}/hospital_bed_and_overbed_table.glb`,
    node: "Hospital_Overbed_Table",
    bounds: { x: [0.21, 1.03], z: [-0.03, 0.47] },
  },
  examCouch: {
    url: `${MODEL_DIR}/hospital_exam_couch_and_cabinet.glb`,
    node: "Hospital_Exam_Couch",
    bounds: { x: [-0.87, -0.17], z: [-0.77, 0.91] },
  },
  supplyCabinet: {
    url: `${MODEL_DIR}/hospital_exam_couch_and_cabinet.glb`,
    node: "Hospital_Medical_Supply_Cabinet",
    bounds: { x: [0.14, 0.94], z: [-0.23, 0.24] },
  },
  ivStand: {
    url: `${MODEL_DIR}/hospital_props_bundle.glb`,
    node: "Hospital_IV_Stand_And_Monitor",
    bounds: { x: [-0.74, -0.25], z: [-0.28, 0.28] },
  },
  utilityCart: {
    url: `${MODEL_DIR}/hospital_props_bundle.glb`,
    node: "Hospital_Medical_Utility_Cart",
    bounds: { x: [0.09, 0.9], z: [-0.24, 0.24] },
  },
  receptionDesk: {
    url: `${MODEL_DIR}/hospital_reception_and_seating.glb`,
    node: "Hospital_Reception_Desk",
    bounds: { x: [-1.2, 0.36], z: [-0.33, 0.35] },
  },
  waitingBench: {
    url: `${MODEL_DIR}/hospital_reception_and_seating.glb`,
    node: "Hospital_Waiting_Bench_Seating",
    bounds: { x: [0.01, 1.51], z: [-0.24, 0.25] },
  },
  waitingChair: {
    url: `${MODEL_DIR}/hospital_waiting_chair.glb`,
    node: "Hospital_Single_Waiting_Chair",
    bounds: { x: [-0.62, -0.06], z: [-0.24, 0.26] },
  },
  sideTable: {
    url: `${MODEL_DIR}/hospital_waiting_chair.glb`,
    node: "Hospital_Waiting_Side_Table",
    bounds: { x: [0.11, 0.57], z: [-0.23, 0.23] },
  },
  wheelchair: {
    url: `${MODEL_DIR}/hospital_wheelchair_and_stretcher.glb`,
    node: "Hospital_Folding_Wheelchair",
    bounds: { x: [-0.86, -0.22], z: [-0.42, 0.44] },
  },
  stretcher: {
    url: `${MODEL_DIR}/hospital_wheelchair_and_stretcher.glb`,
    node: "Hospital_Transport_Stretcher",
    bounds: { x: [0.17, 0.87], z: [-0.93, 0.94] },
  },
} as const satisfies Record<string, { url: string; node: string; bounds: Bounds }>;

export type ClinicFurnitureKey = keyof typeof CLINIC_FURNITURE_MODELS;

/** Where each fixture sits in layout metres. Must match the community clinic venue design. */
export const CLINIC_FIXTURE_ANCHORS: Readonly<Record<string, readonly [number, number]>> = {
  "clinic-consultation-1": [-5, -8],
  "clinic-reception": [-5.2, 7.4],
  "clinic-waiting-seats": [0.8, 7.6],
  "clinic-triage-records": [6.6, 10],
  "clinic-nurses-station": [1.6, -7.2],
  "clinic-emergency-bed": [6.8, -6.2],
  "clinic-observation-beds": [6.8, -1.2],
  "clinic-maternity-beds": [6.8, 3.8],
};

/** Quarter turns about the vertical axis, in degrees. */
export type ClinicYaw = 0 | 90 | 180 | 270;

export type ClinicPlacementOptions = {
  /** Which way the piece faces. The model's default front is +z. */
  yaw?: ClinicYaw;
  /** Not drawn and not blocking until a game event brings it out (e.g. a stretcher for an emergency). */
  hidden?: boolean;
  /** Drawn and blocking, but not a tap target: tapping it does not open the fixture's sheet. */
  passive?: boolean;
  /** Drawn only while the named game event is active (e.g. the stretcher during a clinic accident). Never blocks walking. */
  revealOn?: "accident";
};

export type ClinicPlacement = readonly [
  ClinicFurnitureKey,
  number,
  number,
  ClinicPlacementOptions?,
];

/** Models placed on each fixture. Offsets are layout metres from the fixture's anchor. */
export const CLINIC_FIXTURE_MODELS: Readonly<Record<string, readonly ClinicPlacement[]>> = {
  // Doctor: the desk with the doctor's chair on the north side, facing it.
  "clinic-consultation-1": [
    ["receptionDesk", 0, 0, { yaw: 180 }],
    ["waitingChair", 0, -1.6, { yaw: 0 }],
  ],
  // Reception: the counter faces east, with a two-seat bench for visitors in front of it.
  "clinic-reception": [
    ["receptionDesk", 0, 0, { yaw: 90 }],
    ["waitingBench", 2, 0, { yaw: 270 }],
  ],
  // Two waiting chairs facing each other across the gap.
  "clinic-waiting-seats": [
    ["waitingChair", 0, -0.9, { yaw: 0 }],
    ["waitingChair", 0, 0.9, { yaw: 180 }],
  ],
  // Cupboard against the south wall.
  "clinic-triage-records": [["supplyCabinet", 0, 0, { yaw: 0 }]],
  "clinic-nurses-station": [["waitingChair", 0, 0, { yaw: 0 }]],
  // Beds on the east wall, each with its IV stand or utility cart beside it.
  "clinic-emergency-bed": [
    ["bed", 0, 0, { yaw: 0 }],
    ["ivStand", -2.2, 0.8, { yaw: 0, passive: true }],
    ["stretcher", -2.2, -1.8, { yaw: 0, revealOn: "accident" }],
  ],
  "clinic-observation-beds": [
    ["bed", 0, 0, { yaw: 0 }],
    ["utilityCart", -2.2, 2.8, { yaw: 0, passive: true }],
    ["wheelchair", -2.2, -2, { yaw: 0, hidden: true }],
  ],
  "clinic-maternity-beds": [["bed", 0, 0, { yaw: 0 }]],
};

/** Icon names from lucide-react, mapped to components in the furniture sheet. */
export type ClinicActionIcon =
  | "CalendarPlus"
  | "LogIn"
  | "Info"
  | "ClipboardList"
  | "HeartPulse"
  | "Clock"
  | "BookOpen"
  | "Armchair"
  | "FileText"
  | "Stethoscope"
  | "UserRound"
  | "Briefcase"
  | "BedDouble"
  | "GlassWater"
  | "Smartphone"
  | "Accessibility"
  | "BedSingle"
  | "Baby"
  | "MessageCircleQuestion"
  | "UserRoundCheck"
  | "TestTube"
  | "Syringe"
  | "FlaskConical"
  | "ScanLine"
  | "ScanSearch"
  | "Siren";

/**
 * Player actions for each piece of clinic furniture. `durationSeconds` is how long the action takes,
 * `priceNaira` is what it costs (0 = free). Not wired to effects or payments yet.
 */
export type ClinicFurnitureAction = Readonly<{
  id: string;
  label: string;
  icon: ClinicActionIcon;
  durationSeconds: number;
  priceNaira: number;
  /** Need changes applied by clinic_visit_action. Actions without effects are not available yet. */
  effects?: Readonly<{ health?: number; stress?: number }>;
  /** Only offered while a clinic accident is happening. */
  requiresAccident?: boolean;
}>;

export const CLINIC_FIXTURE_ACTIONS: Readonly<Record<string, readonly ClinicFurnitureAction[]>> = {
  "clinic-reception": [
    {
      id: "book-checkup",
      label: "Book a medical checkup",
      icon: "CalendarPlus",
      durationSeconds: 15,
      priceNaira: 0,
    },
    {
      id: "check-in",
      label: "Check in for a visit",
      icon: "LogIn",
      durationSeconds: 5,
      priceNaira: 0,
    },
    {
      id: "clinic-info",
      label: "Ask for clinic information",
      icon: "Info",
      durationSeconds: 10,
      priceNaira: 0,
    },
    {
      id: "book-scan",
      label: "Book a scan",
      icon: "ScanLine",
      durationSeconds: 20,
      priceNaira: 20000,
      effects: { health: 4 },
    },
    {
      id: "scan-results",
      label: "Ask about a scan",
      icon: "ScanSearch",
      durationSeconds: 15,
      priceNaira: 0,
    },
  ],
  "clinic-triage-records": [
    {
      id: "give-details",
      label: "Give your details",
      icon: "ClipboardList",
      durationSeconds: 15,
      priceNaira: 0,
    },
    {
      id: "blood-pressure",
      label: "Get your blood pressure checked",
      icon: "HeartPulse",
      durationSeconds: 20,
      priceNaira: 0,
      effects: { health: 3 },
    },
  ],
  "clinic-waiting-seats": [
    {
      id: "wait-turn",
      label: "Wait for your turn",
      icon: "Clock",
      durationSeconds: 60,
      priceNaira: 0,
    },
    {
      id: "read-board",
      label: "Read the notice board",
      icon: "BookOpen",
      durationSeconds: 10,
      priceNaira: 0,
    },
    {
      id: "sit-rest",
      label: "Sit and rest",
      icon: "Armchair",
      durationSeconds: 30,
      priceNaira: 0,
      effects: { stress: -5 },
    },
    {
      id: "health-leaflet",
      label: "Pick up a health leaflet",
      icon: "FileText",
      durationSeconds: 5,
      priceNaira: 0,
    },
  ],
  "clinic-consultation-1": [
    {
      id: "full-checkup",
      label: "Have a full medical checkup",
      icon: "Stethoscope",
      durationSeconds: 45,
      priceNaira: 15000,
      effects: { health: 20, stress: -5 },
    },
    {
      id: "sit-doctor",
      label: "Sit down with the doctor",
      icon: "UserRound",
      durationSeconds: 20,
      priceNaira: 0,
    },
    {
      id: "blood-test",
      label: "Get a blood test",
      icon: "TestTube",
      durationSeconds: 30,
      priceNaira: 8000,
      effects: { health: 5 },
    },
    {
      id: "test-results",
      label: "Ask about test results",
      icon: "FlaskConical",
      durationSeconds: 15,
      priceNaira: 0,
    },
    {
      id: "put-bag",
      label: "Put down your bag",
      icon: "Briefcase",
      durationSeconds: 3,
      priceNaira: 0,
    },
  ],
  "clinic-emergency-bed": [
    {
      id: "rest-bed",
      label: "Rest on the bed",
      icon: "BedDouble",
      durationSeconds: 120,
      priceNaira: 0,
      effects: { health: 5, stress: -15 },
    },
    {
      id: "set-drink",
      label: "Set down your drink",
      icon: "GlassWater",
      durationSeconds: 5,
      priceNaira: 0,
    },
    {
      id: "emergency-response",
      label: "Treat the injured",
      icon: "Siren",
      durationSeconds: 20,
      priceNaira: 0,
      effects: { health: 30 },
      requiresAccident: true,
    },
  ],
  "clinic-observation-beds": [
    {
      id: "rest-observation",
      label: "Rest on the bed",
      icon: "BedDouble",
      durationSeconds: 90,
      priceNaira: 0,
      effects: { health: 5, stress: -15 },
    },
    {
      id: "set-phone",
      label: "Set down your phone",
      icon: "Smartphone",
      durationSeconds: 5,
      priceNaira: 0,
    },
    {
      id: "sit-wheelchair",
      label: "Sit in the wheelchair",
      icon: "Accessibility",
      durationSeconds: 10,
      priceNaira: 0,
    },
    {
      id: "lie-stretcher",
      label: "Lie down on the stretcher",
      icon: "BedSingle",
      durationSeconds: 20,
      priceNaira: 0,
    },
  ],
  "clinic-maternity-beds": [
    {
      id: "antenatal",
      label: "Ask about antenatal care",
      icon: "Baby",
      durationSeconds: 15,
      priceNaira: 0,
    },
    {
      id: "pregnancy-check",
      label: "Get a pregnancy check",
      icon: "Baby",
      durationSeconds: 30,
      priceNaira: 6000,
      effects: { health: 8 },
    },
  ],
  "clinic-nurses-station": [
    {
      id: "ask-nurse",
      label: "Ask a nurse a question",
      icon: "MessageCircleQuestion",
      durationSeconds: 10,
      priceNaira: 0,
    },
    {
      id: "wait-nurse",
      label: "Sit down and wait for a nurse",
      icon: "UserRoundCheck",
      durationSeconds: 30,
      priceNaira: 0,
    },
  ],
};

type Extent = { x0: number; x1: number; z0: number; z1: number };

/** A model's footprint once it is turned and placed, in layout metres. */
function placedExtent(anchor: readonly [number, number], placement: ClinicPlacement): Extent {
  const [key, dx, dz, options] = placement;
  const { bounds } = CLINIC_FURNITURE_MODELS[key];
  const yaw = ((options?.yaw ?? 0) * Math.PI) / 180;
  const cos = Math.round(Math.cos(yaw));
  const sin = Math.round(Math.sin(yaw));
  const xs: number[] = [];
  const zs: number[] = [];
  for (const x of bounds.x) {
    for (const z of bounds.z) {
      const sx = x * FURNITURE_SCALE;
      const sz = z * FURNITURE_SCALE;
      xs.push(anchor[0] + dx + sx * cos + sz * sin);
      zs.push(anchor[1] + dz - sx * sin + sz * cos);
    }
  }
  return {
    x0: Math.min(...xs),
    x1: Math.max(...xs),
    z0: Math.min(...zs),
    z1: Math.max(...zs),
  };
}

/** Floor footprints the furniture blocks, in layout metres. Hidden pieces are not there until needed. */
export function clinicFurnitureSolids(): ClinicRect[] {
  const solids: ClinicRect[] = [];
  for (const [fixtureId, placements] of Object.entries(CLINIC_FIXTURE_MODELS)) {
    const anchor = CLINIC_FIXTURE_ANCHORS[fixtureId];
    if (!anchor) continue;
    for (const placement of placements) {
      if (placement[3]?.hidden || placement[3]?.revealOn) continue;
      const e = placedExtent(anchor, placement);
      solids.push({ x: e.x0, z: e.z0, width: e.x1 - e.x0, depth: e.z1 - e.z0 });
    }
  }
  return solids;
}

/** One tap target per fixture: the footprint of its tappable pieces. Passive and hidden pieces are not targets. */
export function clinicFixtureFootprints(): Record<string, ClinicRect> {
  const footprints: Record<string, ClinicRect> = {};
  for (const [fixtureId, placements] of Object.entries(CLINIC_FIXTURE_MODELS)) {
    const anchor = CLINIC_FIXTURE_ANCHORS[fixtureId];
    if (!anchor) continue;
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (const placement of placements) {
      if (placement[3]?.hidden || placement[3]?.revealOn || placement[3]?.passive) continue;
      const e = placedExtent(anchor, placement);
      x0 = Math.min(x0, e.x0);
      x1 = Math.max(x1, e.x1);
      z0 = Math.min(z0, e.z0);
      z1 = Math.max(z1, e.z1);
    }
    if (x0 === Infinity) continue;
    footprints[fixtureId] = { x: x0, z: z0, width: x1 - x0, depth: z1 - z0 };
  }
  return footprints;
}

/** The visible pieces to draw for each fixture, with their world positions and turns. */
export function clinicVisiblePlacements(accidentActive = false): {
  fixtureId: string;
  key: ClinicFurnitureKey;
  x: number;
  z: number;
  yaw: ClinicYaw;
  index: number;
}[] {
  const out: {
    fixtureId: string;
    key: ClinicFurnitureKey;
    x: number;
    z: number;
    yaw: ClinicYaw;
    index: number;
  }[] = [];
  for (const [fixtureId, placements] of Object.entries(CLINIC_FIXTURE_MODELS)) {
    const anchor = CLINIC_FIXTURE_ANCHORS[fixtureId];
    if (!anchor) continue;
    placements.forEach((placement, index) => {
      if (placement[3]?.hidden) return;
      if (placement[3]?.revealOn === "accident" && !accidentActive) return;
      const [key, dx, dz, options] = placement;
      out.push({
        fixtureId,
        key,
        x: anchor[0] + dx,
        z: anchor[1] + dz,
        yaw: options?.yaw ?? 0,
        index,
      });
    });
  }
  return out;
}
