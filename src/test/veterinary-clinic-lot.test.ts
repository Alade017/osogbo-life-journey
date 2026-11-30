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
      expect(route?.some(([x, z]) => Math.abs(x - door.x) < 0.6 && z === door.z)).toBe(true);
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
