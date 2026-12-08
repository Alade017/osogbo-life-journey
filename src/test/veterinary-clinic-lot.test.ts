import { describe, expect, it } from "vitest";
import {
  clinicFixtures,
  clinicRoomDoors,
  clinicStops,
  isInsideVetClinic,
  isInPetRun,
  isVetClinicWalkable,
  VET_LOT,
  vetClinicRoute,
} from "@/game/veterinary-clinic-lot";

describe("Osun Veterinary Clinic layout", () => {
  it("links arrival, all clinic rooms, the supply aisle and the separate pet run", () => {
    for (const stop of clinicStops) {
      expect(vetClinicRoute(VET_LOT.spawn, stop.point)?.at(-1), stop.label).toEqual(stop.point);
      expect(vetClinicRoute(stop.point, VET_LOT.spawn)?.at(-1), stop.label).toEqual(VET_LOT.spawn);
      expect(isInsideVetClinic(stop.point)).toBe(stop.id !== "run");
      expect(isInPetRun(stop.point)).toBe(stop.id === "run");
    }
  });

  it("crosses the actual door openings between the front and rear of the clinic", () => {
    // Routes are simplified to straight segments, so check where each segment crosses the
    // door's wall line rather than requiring a waypoint on it.
    for (const door of clinicRoomDoors.slice(1)) {
      const route = vetClinicRoute([door.x, 0], door.arrival);
      expect(route?.at(-1)).toEqual(door.arrival);
      const crossesInOpening = (route ?? []).some((a, i, pts) => {
        const b = pts[i + 1];
        if (!b) return false;
        const [ax, az] = a;
        const [bx, bz] = b;
        if ((az - door.z) * (bz - door.z) > 0 || az === bz) return false;
        const t = (door.z - az) / (bz - az);
        const x = ax + (bx - ax) * t;
        return Math.abs(x - door.x) < door.width / 2;
      });
      expect(crossesInOpening, door.id).toBe(true);
    }
    expect(isVetClinicWalkable([0, 7])).toBe(true);
    expect(isVetClinicWalkable([4, 7])).toBe(false);
    expect(isVetClinicWalkable([16.5, 5])).toBe(true);
    expect(isVetClinicWalkable([13, 5])).toBe(false);
  });

  it("blocks walk targets inside shelves, examination tables and play equipment", () => {
    const fixtures = [
      ...clinicFixtures.shelves,
      ...clinicFixtures.examTables,
      clinicFixtures.groomingBath,
      clinicFixtures.ramp,
      clinicFixtures.tunnel,
    ];
    for (const { x, z } of fixtures) expect(vetClinicRoute(VET_LOT.spawn, [x, z])).toBeNull();
    expect(vetClinicRoute(VET_LOT.spawn, [NaN, 0])).toBeNull();
  });
});
