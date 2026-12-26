import { describe, expect, it } from "vitest";
import {
  canWalkInHospital,
  hospital,
  hospitalRooms,
  hospitalMachineInventory,
  hospitalRoute,
  hospitalStairPath,
} from "@/game/specialist-hospital";
import { townAnchorForSlug } from "@/game/town-neighborhood";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";
import townData from "@/data/osogbo-town.json";
import { MAP_LANDMARK_LOCATION_SLUG } from "@/components/map/map-location-links";

describe("Osun Specialist Hospital", () => {
  it("uses the existing hospital route and keeps the veterinary clinic separate", () => {
    expect(MAP_LANDMARK_LOCATION_SLUG["state-hospital"]).toBe("state-hospital");
    expect(townAnchorForSlug("state-hospital")).toBeNull();
    expect(townData.landmarks.find(({ id }) => id === "state-hospital")).toMatchObject({
      label: "Osun Specialist Hospital",
      locationSlug: "state-hospital",
      districtId: "oke-baale",
    });
    const design = getLocationVenueDesign("state-hospital", "Green Cross Clinic");
    expect(design.name).toBe("Osun Specialist Hospital");
    expect(resolveVenueScene("state-hospital", design)).toBe("specialistHospital");
    expect(resolveVenueScene("general-hospital", design)).toBe("veterinaryClinic");
  });

  it("defines the machines assigned to hospital departments", () => {
    expect(hospitalMachineInventory.map(({ id }) => id)).toEqual([
      "ct-scanner", "x-ray", "ultrasound", "patient-monitor", "ventilator",
      "incubator", "anaesthesia-workstation", "operating-light", "autoclave",
    ]);
  });

  it("has clear forecourt routes around the ambulance and parking", () => {
    expect(hospitalRoute("grounds", hospital.spawn, hospital.porch)?.at(-1)).toEqual(
      hospital.porch,
    );
    expect(hospitalRoute("grounds", hospital.porch, hospital.ambulanceStop)?.at(-1)).toEqual(
      hospital.ambulanceStop,
    );
    expect(canWalkInHospital("grounds", [-17.4, 12])).toBe(false);
    expect(canWalkInHospital("grounds", [0, 0])).toBe(false);
  });

  it("connects every room to the available stair and lift routes with real door openings", () => {
    for (const floor of [0, 1, 2] as const) {
      const approach = floor === 0 ? hospital.lowerApproach : floor === 1 ? hospital.upperApproach : hospital.topApproach;
      for (const room of hospitalRooms[floor]) {
        expect(hospitalRoute(floor, approach, room.point)?.at(-1), room.label).toEqual(room.point);
        expect(hospitalRoute(floor, room.point, hospital.liftApproach)?.at(-1), room.label).toEqual(
          hospital.liftApproach,
        );
      }
      if (floor < 2) expect(canWalkInHospital(floor, [hospital.stairX, -5])).toBe(false);
      expect(canWalkInHospital(floor, hospital.liftCabin)).toBe(false);
    }
    expect(canWalkInHospital(2, [hospital.stairX, -5])).toBe(true);
    expect(hospitalStairPath(0, "up").at(-1)).toEqual([-3.5, hospital.rise, -10]);
    expect(hospitalStairPath(1, "down").at(-1)).toEqual([-3.5, 0, -1.5]);
    expect(hospitalStairPath(1, "down")[0]).toEqual([-3.5, hospital.rise, -9]);
    expect(hospitalStairPath(1, "up")).toEqual([]);
    expect(hospitalStairPath(2, "up")).toEqual([]);
    expect(hospitalStairPath(2, "down")).toEqual([]);
  });
});
