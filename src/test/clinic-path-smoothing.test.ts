import { expect, it } from "vitest";
import { canWalkClinic, clinicPath, CLINIC_SPAWN } from "@/game/clinic-navigation";
import { smoothClinicPath } from "@/game/clinic-path-smoothing";

it("keeps the path's start and end and stays walkable", () => {
  const path = clinicPath([CLINIC_SPAWN[0], CLINIC_SPAWN[1]], [-10, 9.35]);
  expect(path).not.toBeNull();
  const smooth = smoothClinicPath(path!);
  expect(smooth[0]).toEqual(path![0]);
  expect(smooth[smooth.length - 1]).toEqual(path![path!.length - 1]);
  for (const point of smooth) expect(canWalkClinic(point), point.join(",")).toBe(true);
});

it("leaves a straight path unchanged", () => {
  const straight = [
    [0, 0],
    [1, 0],
    [2, 0],
  ] as const;
  expect(smoothClinicPath(straight)).toEqual([...straight]);
});
