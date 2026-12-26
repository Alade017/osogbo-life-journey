import { describe, expect, it } from "vitest";
import { canWalkClinic, clinicPath } from "@/game/clinic-navigation";

describe("clinic grounds", () => {
  it("connects the building interior to the yard through the entrance", () => {
    const route = clinicPath([4, 10], [4, 26]);
    expect(route).not.toBeNull();
    expect(route?.some(([, z]) => z > 18)).toBe(true);
  });

  it("opens the visitor gate in the south fence", () => {
    // The gate is reachable up to the yard edge; there is no road beyond it yet.
    expect(canWalkClinic([4, 28.5])).toBe(true);
    expect(canWalkClinic([4, 29.2])).toBe(false);
  });

  it("keeps the rest of the south fence closed", () => {
    expect(canWalkClinic([15, 28.6])).toBe(false);
    expect(canWalkClinic([-32, 28.6])).toBe(false);
  });

  it("keeps the building wall closed except at the entrance", () => {
    expect(canWalkClinic([15, 18.3])).toBe(false);
    expect(canWalkClinic([4, 18.3])).toBe(true);
  });

  it("blocks the ambulance, the security post and the water tower", () => {
    expect(canWalkClinic([-28, -3])).toBe(false);
    expect(canWalkClinic([-6, 25])).toBe(false);
    expect(canWalkClinic([27, -19])).toBe(false);
  });

  it("routes around the ambulance rather than through it", () => {
    const route = clinicPath([-28, -12], [-28, 6]);
    expect(route).not.toBeNull();
    expect(route?.every(([x, z]) => !(Math.abs(x + 28) < 1.5 && Math.abs(z + 3) < 3))).toBe(true);
  });

  it("reaches the grounds beyond the building from the entrance", () => {
    expect(clinicPath([4, 10], [20, 24])).not.toBeNull();
  });
});
