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
  "clinic-triage-records": [-10.5, 12],
  "clinic-reception": [-6, 12],
  "clinic-waiting-seats": [-11, 10.5],
  "clinic-consultation-1": [-9, -12],
  "clinic-emergency-bed": [1, -12],
  "clinic-nurses-station": [8.75, -12],
  "clinic-lab-bench": [8, -1.5],
  "clinic-observation-beds": [-9, -0.7],
  "clinic-maternity-beds": [-3, -0.7],
  "clinic-diagnostics-desk": [10.5, 1.5],
};

/** Models placed on each fixture. Offsets are layout metres from the fixture's anchor. */
export const CLINIC_FIXTURE_MODELS: Readonly<
  Record<string, readonly (readonly [ClinicFurnitureKey, number, number])[]>
> = {
  "clinic-reception": [["receptionDesk", 0, 0]],
  "clinic-triage-records": [["supplyCabinet", 0, 0]],
  "clinic-waiting-seats": [
    ["waitingBench", 0, 0],
    ["waitingChair", 2.6, 0.6],
    ["sideTable", 3.6, 0.6],
  ],
  "clinic-consultation-1": [
    ["examCouch", 0, 0],
    ["supplyCabinet", 2.6, 0],
    ["waitingChair", -2.6, 0.6],
  ],
  "clinic-emergency-bed": [
    ["bed", 0, 0],
    ["bed", -3.4, 0],
    ["overbedTable", 2.4, 0],
    ["ivStand", 5.6, 0.4],
  ],
  "clinic-observation-beds": [
    ["bed", 0, 0],
    ["wheelchair", 0, 2.2],
    ["stretcher", 2.2, 0],
  ],
  "clinic-maternity-beds": [
    ["bed", 0, 0],
    ["bed", 0, 3.4],
  ],
  "clinic-nurses-station": [["utilityCart", 0, 0]],
  "clinic-lab-bench": [["supplyCabinet", 0, 0]],
  "clinic-diagnostics-desk": [["utilityCart", 0, 0]],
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
