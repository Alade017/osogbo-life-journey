import { describe, expect, it } from "vitest";
import { AnimationClip, Group, Object3D } from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { discoverTransportVehicle } from "@/game/transport-vehicle-assets";

function fixture() {
  const root = new Group();
  for (const name of ["seat_driver", "seat_pax_10", "seat_pax_2", "wheel_f"]) {
    const node = new Object3D();
    node.name = name;
    root.add(node);
  }
  return root;
}

const clips = [new AnimationClip("wheel_roll_cycle", 1, [])];

describe("transport asset discovery", () => {
  it("discovers and numerically sorts passenger anchors", () => {
    const result = discoverTransportVehicle(fixture(), clips);
    expect(result.driver.name).toBe("seat_driver");
    expect(result.passengers.map((node) => node.name)).toEqual(["seat_pax_2", "seat_pax_10"]);
    expect(result.wheels.map((node) => node.name)).toEqual(["wheel_f"]);
  });

  it("rejects missing required nodes or wheel animation", () => {
    expect(() => discoverTransportVehicle(new Group(), clips)).toThrow();
    expect(() => discoverTransportVehicle(fixture(), [])).toThrow();
  });

  it("keeps cloned vehicle transforms independent", () => {
    const source = fixture();
    const a = discoverTransportVehicle(clone(source), clips);
    const b = discoverTransportVehicle(clone(source), clips);
    a.wheels[0]!.rotation.x = 1;
    expect(b.wheels[0]!.rotation.x).toBe(0);
    expect(a.driver).not.toBe(b.driver);
  });
});
