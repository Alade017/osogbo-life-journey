import { describe, expect, it } from "vitest";
import {
  AMBULANCE_HALF_WIDTH,
  AMBULANCE_MODEL_SCALE,
  AMBULANCE_WORLD_SIZE,
  accidentSpotPoint,
  ambulanceParkPoint,
  parkedAmbulanceRect,
} from "@/game/clinic-ambulance-spot";
import { CLINIC_EXTERIOR, CLINIC_SCALE, CLINIC_STREET_LANES } from "@/game/community-clinic-layout";

const nearLaneStart =
  CLINIC_EXTERIOR.yardDepth / 2 + CLINIC_STREET_LANES.walkwayDepth + CLINIC_STREET_LANES.kerbDepth;
const medianZ = nearLaneStart + CLINIC_STREET_LANES.roadDepth / 2;

describe("ambulance parking", () => {
  it("is modelled at real size next to the 1.7 m character", () => {
    expect(AMBULANCE_MODEL_SCALE * CLINIC_SCALE).toBeCloseTo(1);
    expect(AMBULANCE_WORLD_SIZE.width).toBeCloseTo(2.4);
    expect(AMBULANCE_WORLD_SIZE.length).toBeCloseTo(5.7);
  });

  it("parks on the kerb side of the road, not across the median", () => {
    const [, z] = ambulanceParkPoint();
    expect(z - AMBULANCE_HALF_WIDTH).toBeGreaterThanOrEqual(nearLaneStart);
    expect(z + AMBULANCE_HALF_WIDTH).toBeLessThan(medianZ);
  });

  it("leaves the far lane free", () => {
    const rect = parkedAmbulanceRect();
    expect(rect.z + rect.depth).toBeLessThan(medianZ);
    expect(rect.z).toBeGreaterThanOrEqual(nearLaneStart);
  });

  it("puts the injured player on the road beside the ambulance, clear of its footprint", () => {
    const [, parkZ] = ambulanceParkPoint();
    const [, spotZ] = accidentSpotPoint();
    expect(spotZ).toBeGreaterThan(parkZ + AMBULANCE_HALF_WIDTH);
    expect(spotZ).toBeLessThan(medianZ);
  });
});
