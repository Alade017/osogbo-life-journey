import { Suspense, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import type { VenueFixture } from "@/lib/location-venue-designs";

const MODEL_DIR = "/models/clinic-furniture";

/** The hospital models are at real size; the stylised clinic reads better at this scale. */
const FURNITURE_SCALE = 1.5;

const MODELS = {
  bed: { url: `${MODEL_DIR}/hospital_bed_and_overbed_table.glb`, node: "Hospital_Patient_Bed" },
  overbedTable: {
    url: `${MODEL_DIR}/hospital_bed_and_overbed_table.glb`,
    node: "Hospital_Overbed_Table",
  },
  examCouch: {
    url: `${MODEL_DIR}/hospital_exam_couch_and_cabinet.glb`,
    node: "Hospital_Exam_Couch",
  },
  supplyCabinet: {
    url: `${MODEL_DIR}/hospital_exam_couch_and_cabinet.glb`,
    node: "Hospital_Medical_Supply_Cabinet",
  },
  ivStand: { url: `${MODEL_DIR}/hospital_props_bundle.glb`, node: "Hospital_IV_Stand_And_Monitor" },
  utilityCart: {
    url: `${MODEL_DIR}/hospital_props_bundle.glb`,
    node: "Hospital_Medical_Utility_Cart",
  },
  receptionDesk: {
    url: `${MODEL_DIR}/hospital_reception_and_seating.glb`,
    node: "Hospital_Reception_Desk",
  },
  waitingBench: {
    url: `${MODEL_DIR}/hospital_reception_and_seating.glb`,
    node: "Hospital_Waiting_Bench_Seating",
  },
  waitingChair: {
    url: `${MODEL_DIR}/hospital_waiting_chair.glb`,
    node: "Hospital_Single_Waiting_Chair",
  },
  sideTable: {
    url: `${MODEL_DIR}/hospital_waiting_chair.glb`,
    node: "Hospital_Waiting_Side_Table",
  },
  wheelchair: {
    url: `${MODEL_DIR}/hospital_wheelchair_and_stretcher.glb`,
    node: "Hospital_Folding_Wheelchair",
  },
  stretcher: {
    url: `${MODEL_DIR}/hospital_wheelchair_and_stretcher.glb`,
    node: "Hospital_Transport_Stretcher",
  },
} as const;

type ModelKey = keyof typeof MODELS;

/** Models placed on each clinic fixture. Offsets are metres from the fixture's position. */
const FIXTURE_MODELS: Readonly<Record<string, readonly (readonly [ModelKey, number, number])[]>> = {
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
    ["bed", 0, 3.4],
    ["overbedTable", 2.4, 0],
    ["ivStand", -2.4, 0.4],
  ],
  "clinic-observation-beds": [
    ["bed", 0, 0],
    ["wheelchair", 0, 2.2],
    ["stretcher", 2.2, 0],
  ],
  "clinic-maternity-beds": [
    ["bed", 0, 0],
    ["bed", 3.4, 0],
  ],
  "clinic-nurses-station": [["utilityCart", 0, 0]],
  "clinic-lab-bench": [["supplyCabinet", 0, 0]],
  "clinic-diagnostics-desk": [["utilityCart", 0, 0]],
};

/** One named part of a GLB, cloned so each placement gets its own object. */
function ClinicModelPart({
  model,
  position,
}: {
  model: (typeof MODELS)[ModelKey];
  position: readonly [number, number, number];
}) {
  const { scene } = useGLTF(model.url);
  const part = useMemo(() => {
    const node = scene.getObjectByName(model.node);
    return node ? node.clone(true) : null;
  }, [scene, model.node]);
  if (!part) return null;
  return <primitive object={part} position={position} scale={FURNITURE_SCALE} />;
}

/** The hospital furniture on the clinic's fixtures, placed at each fixture's position. */
export function ClinicFurniture({ fixtures }: { fixtures: readonly VenueFixture[] }) {
  return (
    <Suspense fallback={null}>
      <group name="clinic-furniture">
        {fixtures.flatMap((fixture) =>
          (FIXTURE_MODELS[fixture.id] ?? []).map(([key, dx, dz], index) => (
            <ClinicModelPart
              key={`${fixture.id}:${key}:${index}`}
              model={MODELS[key]}
              position={[fixture.position[0] + dx, 0, fixture.position[1] + dz]}
            />
          )),
        )}
      </group>
    </Suspense>
  );
}
