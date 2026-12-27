import { expect, it } from "vitest";
import {
  clinicPath,
  canWalkClinic,
  CLINIC_SPAWN,
  CLINIC_ROOM_APPROACH,
  CLINIC_STABLE_APPROACH,
} from "@/game/clinic-navigation";

it("connects the entrance to every blueprint room through its authored door", () => {
  const destinations = [
    ...new Map(
      Object.values(CLINIC_ROOM_APPROACH).map((point) => [point.join(","), point]),
    ).values(),
  ];
  for (const to of destinations) {
    const path = clinicPath(CLINIC_SPAWN, to);
    expect(path, "route to " + to.join(",")).not.toBeNull();
    expect(path?.[0]).toEqual(CLINIC_SPAWN);
    expect(path?.at(-1)).toEqual(to);
    for (let index = 1; index < (path?.length ?? 0); index++) {
      const from = path![index - 1]!;
      const next = path![index]!;
      for (let step = 0; step <= 10; step++) {
        const t = step / 10;
        expect(
          canWalkClinic([from[0] * (1 - t) + next[0] * t, from[1] * (1 - t) + next[1] * t]),
        ).toBe(true);
      }
    }
  }
});

it("keeps the entrance, cross-corridors and room approaches walkable", () => {
  for (const point of [
    CLINIC_SPAWN,
    [0, 6],
    [0, 0],
    CLINIC_STABLE_APPROACH.reception,
    CLINIC_STABLE_APPROACH.waiting,
    CLINIC_STABLE_APPROACH.exam,
  ] as const)
    expect(canWalkClinic(point)).toBe(true);
});

it("keeps the open interior walkable and blocks outer walls, exterior coordinates and invalid positions", () => {
  // The interior has no furniture or partitions, so former furniture spots are open floor.
  for (const point of [
    [-19.5, 13.2],
    [-11.5, 13.2],
    [-3, -14.2],
  ] as const)
    expect(canWalkClinic(point)).toBe(true);

  // The outer wall still blocks the exterior west edge of the building.
  expect(canWalkClinic([-22, 0])).toBe(false);
  for (const point of [
    [40, 40],
    [NaN, 2],
  ] as const)
    expect(canWalkClinic(point)).toBe(false);

  expect(clinicPath(CLINIC_SPAWN, [-19.5, 13.2])).not.toBeNull();
  expect(clinicPath(CLINIC_SPAWN, [40, 40])).toBeNull();
});
