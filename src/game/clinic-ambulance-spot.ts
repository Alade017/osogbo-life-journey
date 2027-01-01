import { CLINIC_EXTERIOR, CLINIC_SCALE, CLINIC_STREET_LANES } from "@/game/community-clinic-layout";

/**
 * The ambulance as modelled, in metres. The clinic blueprint is drawn at CLINIC_SCALE, so the model
 * is scaled back up by the same amount to appear at its real size next to the 1.7 m character.
 */
export const AMBULANCE_WORLD_SIZE = { width: 2.4, length: 5.7 } as const;
export const AMBULANCE_MODEL_SCALE = 1 / CLINIC_SCALE;

/** Half the ambulance's footprint, in layout metres (the blueprint's own units). */
export const AMBULANCE_HALF_WIDTH = AMBULANCE_WORLD_SIZE.width / CLINIC_SCALE / 2;
export const AMBULANCE_HALF_LENGTH = AMBULANCE_WORLD_SIZE.length / CLINIC_SCALE / 2;

/** Clearance between the parked ambulance and the kerb, in layout metres. */
const KERB_CLEARANCE = 0.3;
/** How far beyond the ambulance's edge, toward the median, the injured player lies. */
const PATIENT_BESIDE = 1.5;

/** Start of the near lane: the kerb side of the road, the side nearest the clinic yard. */
function nearLaneStartZ() {
  const fenceZ = CLINIC_EXTERIOR.yardDepth / 2;
  return fenceZ + CLINIC_STREET_LANES.walkwayDepth + CLINIC_STREET_LANES.kerbDepth;
}

/**
 * Where the ambulance parks: in the near lane, against the kerb, parallel to the road, so it does not
 * block the road. Layout metres.
 */
export function ambulanceParkPoint(): readonly [number, number] {
  return [
    CLINIC_EXTERIOR.ambulanceGateX + 6,
    nearLaneStartZ() + AMBULANCE_HALF_WIDTH + KERB_CLEARANCE,
  ];
}

/** Where the injured player lies: on the road beside the parked ambulance, toward the median. */
export function accidentSpotPoint(): readonly [number, number] {
  const [x, z] = ambulanceParkPoint();
  return [x, z + AMBULANCE_HALF_WIDTH + PATIENT_BESIDE];
}

/** The footprint the parked ambulance blocks for walking, in layout metres. */
export function parkedAmbulanceRect() {
  const [x, z] = ambulanceParkPoint();
  return {
    x: x - AMBULANCE_HALF_LENGTH,
    z: z - AMBULANCE_HALF_WIDTH,
    width: AMBULANCE_HALF_LENGTH * 2,
    depth: AMBULANCE_HALF_WIDTH * 2,
  };
}

/** Parked parallel to the road, facing along it (+x). */
export const AMBULANCE_PARK_YAW = Math.PI / 2;
