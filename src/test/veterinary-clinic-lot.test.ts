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
    for (const door of clinicRoomDoors.slice(1)) {
      const route = vetClinicRoute([door.x, 0], door.arrival);
      expect(route?.at(-1)).toEqual(door.arrival);
      // The route may use straight segments, so check that a segment passes through the opening.
      const crossesOpening = (route ?? []).some((point, i, path) => {
        const previous = path[i - 1];
        if (!previous) return false;
        const [, z0] = previous;
        const [x1, z1] = point;
        const between = (z0 - door.z) * (z1 - door.z) <= 0;
        const alongX = Math.max(Math.abs(previous[0] - door.x), Math.abs(x1 - door.x));
        return between && alongX < 0.6;
      });
      expect(crossesOpening).toBe(true);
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
