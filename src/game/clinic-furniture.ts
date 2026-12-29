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
  "clinic-triage-records": [-8.4, 9.6],
  "clinic-reception": [-4.8, 9.6],
  "clinic-waiting-seats": [-8.8, 8.4],
  "clinic-consultation-1": [-8.6, -9.2],
  "clinic-emergency-bed": [-0.4, -9.6],
  "clinic-nurses-station": [7, -9.6],
  "clinic-lab-bench": [6.4, -1.2],
  "clinic-observation-beds": [-7.6, -1.2],
  "clinic-maternity-beds": [0.6, -1.2],
  "clinic-diagnostics-desk": [8.4, 1.2],
};

/** Models placed on each fixture. Offsets are layout metres from the fixture's anchor. Staff pieces are for the clinic team. */
export const CLINIC_FIXTURE_MODELS: Readonly<
  Record<string, readonly (readonly [ClinicFurnitureKey, number, number])[]>
> = {
  "clinic-reception": [["receptionDesk", 0, 0]],
  "clinic-triage-records": [
    ["supplyCabinet", 0, 0],
    ["waitingChair", 1.0, 1.6],
  ],
  "clinic-waiting-seats": [
    ["waitingBench", 0, 0],
    ["waitingChair", 0.4, -1.0],
    ["sideTable", 2.4, -1.0],
  ],
  "clinic-consultation-1": [
    ["examCouch", 0, 0],
    ["supplyCabinet", -0.4, 2.2],
    ["waitingChair", 2.0, 0],
    ["sideTable", 3.6, 0],
  ],
  "clinic-emergency-bed": [
    ["bed", 0, 0],
    ["bed", 1.8, 0],
    ["overbedTable", 2.0, 0],
    ["ivStand", 3.8, -1.4],
  ],
  "clinic-observation-beds": [
    ["bed", 0, 0],
    ["sideTable", 1.0, 0],
    ["wheelchair", 0, 2.6],
    ["stretcher", 3.2, 0],
  ],
  "clinic-maternity-beds": [
    ["bed", 0, 0],
    ["bed", 1.8, 0],
  ],
  "clinic-nurses-station": [
    ["utilityCart", -1.8, -0.8],
    ["supplyCabinet", 0, 0],
    ["waitingChair", -0.6, 1.8],
  ],
  "clinic-lab-bench": [
    ["supplyCabinet", 0, 0],
    ["waitingChair", -2.2, 0],
  ],
  "clinic-diagnostics-desk": [["utilityCart", 0, 0]],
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
  | "ScanSearch";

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
}>;

export const CLINIC_FIXTURE_ACTIONS: Readonly<Record<string, readonly ClinicFurnitureAction[]>> = {
  "clinic-reception": [
    {
      id: "book-checkup",
      label: "Book a medical checkup",
      icon: "CalendarPlus",
      durationSeconds: 30,
      priceNaira: 0,
    },
    {
      id: "check-in",
      label: "Check in for a visit",
      icon: "LogIn",
      durationSeconds: 15,
      priceNaira: 0,
    },
    {
      id: "clinic-info",
      label: "Ask for clinic information",
      icon: "Info",
      durationSeconds: 20,
      priceNaira: 0,
    },
  ],
  "clinic-triage-records": [
    {
      id: "give-details",
      label: "Give your details",
      icon: "ClipboardList",
      durationSeconds: 45,
      priceNaira: 0,
    },
    {
      id: "blood-pressure",
      label: "Get your blood pressure checked",
      icon: "HeartPulse",
      durationSeconds: 60,
      priceNaira: 0,
      effects: { health: 3 },
    },
  ],
  "clinic-waiting-seats": [
    {
      id: "wait-turn",
      label: "Wait for your turn",
      icon: "Clock",
      durationSeconds: 120,
      priceNaira: 0,
    },
    {
      id: "read-board",
      label: "Read the notice board",
      icon: "BookOpen",
      durationSeconds: 30,
      priceNaira: 0,
    },
    {
      id: "sit-rest",
      label: "Sit and rest",
      icon: "Armchair",
      durationSeconds: 90,
      priceNaira: 0,
      effects: { stress: -5 },
    },
    {
      id: "health-leaflet",
      label: "Pick up a health leaflet",
      icon: "FileText",
      durationSeconds: 15,
      priceNaira: 0,
    },
  ],
  "clinic-consultation-1": [
    {
      id: "full-checkup",
      label: "Have a full medical checkup",
      icon: "Stethoscope",
      durationSeconds: 900,
      priceNaira: 15000,
      effects: { health: 20, stress: -5 },
    },
    {
      id: "sit-doctor",
      label: "Sit down with the doctor",
      icon: "UserRound",
      durationSeconds: 240,
      priceNaira: 0,
    },
    {
      id: "put-bag",
      label: "Put down your bag",
      icon: "Briefcase",
      durationSeconds: 10,
      priceNaira: 0,
    },
  ],
  "clinic-emergency-bed": [
    {
      id: "rest-bed",
      label: "Rest on the bed",
      icon: "BedDouble",
      durationSeconds: 600,
      priceNaira: 0,
      effects: { health: 5, stress: -15 },
    },
    {
      id: "set-drink",
      label: "Set down your drink",
      icon: "GlassWater",
      durationSeconds: 10,
      priceNaira: 0,
    },
  ],
  "clinic-observation-beds": [
    {
      id: "rest-observation",
      label: "Rest on the bed",
      icon: "BedDouble",
      durationSeconds: 900,
      priceNaira: 0,
      effects: { health: 5, stress: -15 },
    },
    {
      id: "set-phone",
      label: "Set down your phone",
      icon: "Smartphone",
      durationSeconds: 10,
      priceNaira: 0,
    },
    {
      id: "sit-wheelchair",
      label: "Sit in the wheelchair",
      icon: "Accessibility",
      durationSeconds: 60,
      priceNaira: 0,
    },
    {
      id: "lie-stretcher",
      label: "Lie down on the stretcher",
      icon: "BedSingle",
      durationSeconds: 120,
      priceNaira: 0,
    },
  ],
  "clinic-maternity-beds": [
    {
      id: "antenatal",
      label: "Ask about antenatal care",
      icon: "Baby",
      durationSeconds: 180,
      priceNaira: 0,
    },
    {
      id: "pregnancy-check",
      label: "Get a pregnancy check",
      icon: "Baby",
      durationSeconds: 300,
      priceNaira: 6000,
      effects: { health: 8 },
    },
  ],
  "clinic-nurses-station": [
    {
      id: "ask-nurse",
      label: "Ask a nurse a question",
      icon: "MessageCircleQuestion",
      durationSeconds: 60,
      priceNaira: 0,
    },
    {
      id: "wait-nurse",
      label: "Sit down and wait for a nurse",
      icon: "UserRoundCheck",
      durationSeconds: 180,
      priceNaira: 0,
    },
  ],
  "clinic-lab-bench": [
    {
      id: "blood-test",
      label: "Get a blood test",
      icon: "TestTube",
      durationSeconds: 240,
      priceNaira: 8000,
      effects: { health: 5 },
    },
    {
      id: "give-sample",
      label: "Give a sample",
      icon: "Syringe",
      durationSeconds: 60,
      priceNaira: 0,
    },
    {
      id: "test-results",
      label: "Ask about test results",
      icon: "FlaskConical",
      durationSeconds: 90,
      priceNaira: 0,
    },
    {
      id: "sit-lab-wait",
      label: "Sit down while you wait",
      icon: "Clock",
      durationSeconds: 300,
      priceNaira: 0,
    },
  ],
  "clinic-diagnostics-desk": [
    {
      id: "book-scan",
      label: "Book a scan",
      icon: "ScanLine",
      durationSeconds: 45,
      priceNaira: 20000,
      effects: { health: 4 },
    },
    {
      id: "scan-results",
      label: "Ask about a scan",
      icon: "ScanSearch",
      durationSeconds: 120,
      priceNaira: 0,
    },
  ],
};

/** Floor footprints the furniture blocks, in layout metres. Each piece's footprint is its measured bounds, scaled and placed. */
export function clinicFurnitureSolids(): ClinicRect[] {
  const solids: ClinicRect[] = [];
  for (const [fixtureId, placements] of Object.entries(CLINIC_FIXTURE_MODELS)) {
    const anchor = CLINIC_FIXTURE_ANCHORS[fixtureId];
    if (!anchor) continue;
    for (const [key, dx, dz] of placements) {
      const { bounds } = CLINIC_FURNITURE_MODELS[key];
      const x0 = anchor[0] + dx + bounds.x[0] * FURNITURE_SCALE;
      const x1 = anchor[0] + dx + bounds.x[1] * FURNITURE_SCALE;
      const z0 = anchor[1] + dz + bounds.z[0] * FURNITURE_SCALE;
      const z1 = anchor[1] + dz + bounds.z[1] * FURNITURE_SCALE;
      solids.push({
        x: Math.min(x0, x1),
        z: Math.min(z0, z1),
        width: Math.abs(x1 - x0),
        depth: Math.abs(z1 - z0),
      });
    }
  }
  return solids;
}

/** One tap target per fixture: the bounding footprint of all its pieces, in layout metres. */
export function clinicFixtureFootprints(): Record<string, ClinicRect> {
  const footprints: Record<string, ClinicRect> = {};
  for (const [fixtureId, placements] of Object.entries(CLINIC_FIXTURE_MODELS)) {
    const anchor = CLINIC_FIXTURE_ANCHORS[fixtureId];
    if (!anchor) continue;
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (const [key, dx, dz] of placements) {
      const { bounds } = CLINIC_FURNITURE_MODELS[key];
      x0 = Math.min(x0, anchor[0] + dx + bounds.x[0] * FURNITURE_SCALE);
      x1 = Math.max(x1, anchor[0] + dx + bounds.x[1] * FURNITURE_SCALE);
      z0 = Math.min(z0, anchor[1] + dz + bounds.z[0] * FURNITURE_SCALE);
      z1 = Math.max(z1, anchor[1] + dz + bounds.z[1] * FURNITURE_SCALE);
    }
    footprints[fixtureId] = { x: x0, z: z0, width: x1 - x0, depth: z1 - z0 };
  }
  return footprints;
}
