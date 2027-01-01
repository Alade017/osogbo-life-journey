import { describe, expect, it } from "vitest";
import { canWalkClinic, clinicPath } from "@/game/clinic-navigation";
import { CLINIC_BUILDING, CLINIC_EXTERIOR } from "@/game/community-clinic-layout";

// Positions come from the layout so these checks follow any change to the yard or the building.
const yardHalfDepth = CLINIC_EXTERIOR.yardDepth / 2;
const yardHalfWidth = CLINIC_EXTERIOR.yardWidth / 2;
// The south fence is a thin line along the yard edge, with a gap for the visitor gate.
const southFenceZ = yardHalfDepth - 0.5;
const buildingSouthWallZ = CLINIC_BUILDING.depth / 2;
const [ambulanceX, ambulanceZ] = CLINIC_EXTERIOR.ambulance;
const [securityX, securityZ] = CLINIC_EXTERIOR.securityPost;
const [towerX, towerZ] = CLINIC_EXTERIOR.waterTower;

describe("clinic grounds", () => {
  it("connects the building interior to the yard through the entrance", () => {
    const route = clinicPath([4, 10], [4, yardHalfDepth - 1]);
    expect(route).not.toBeNull();
    expect(route?.some(([, z]) => z > buildingSouthWallZ)).toBe(true);
  });

  it("opens the visitor gate in the south fence", () => {
    expect(canWalkClinic([CLINIC_EXTERIOR.visitorGateX, southFenceZ])).toBe(true);
  });

  it("keeps the rest of the south fence closed", () => {
    expect(canWalkClinic([15, southFenceZ])).toBe(false);
    expect(canWalkClinic([-10, southFenceZ])).toBe(false);
  });

  it("keeps the building wall closed except at the entrance", () => {
    expect(canWalkClinic([-6, buildingSouthWallZ])).toBe(false);
    expect(canWalkClinic([CLINIC_EXTERIOR.visitorGateX, buildingSouthWallZ])).toBe(true);
  });

  it("blocks the ambulance, the security post and the water tower", () => {
    expect(canWalkClinic([ambulanceX, ambulanceZ])).toBe(false);
    expect(canWalkClinic([securityX, securityZ])).toBe(false);
    expect(canWalkClinic([towerX, towerZ])).toBe(false);
  });

  it("routes around the ambulance rather than through it", () => {
    const route = clinicPath([ambulanceX - 6, ambulanceZ], [ambulanceX + 6, ambulanceZ]);
    expect(route).not.toBeNull();
    expect(
      route?.every(([x, z]) => !(Math.abs(x - ambulanceX) < 0.6 && Math.abs(z - ambulanceZ) < 1)),
    ).toBe(true);
  });

  it("reaches the grounds beyond the building from the entrance", () => {
    expect(clinicPath([4, 10], [yardHalfWidth - 4, yardHalfDepth - 2])).not.toBeNull();
  });
});
