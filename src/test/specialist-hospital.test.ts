import { describe, expect, it } from "vitest";
import {
  canWalkInHospital,
  hospital,
  hospitalRooms,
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
    expect(MAP_LANDMARK_LOCATION_SLUG["state-hospital"]).toBe("osun-specialist-hospital");
    expect(townAnchorForSlug("osun-specialist-hospital")).toBeNull();
    expect(townData.landmarks.find(({ id }) => id === "state-hospital")).toMatchObject({
      label: "Osun Specialist Hospital",
      locationSlug: "osun-specialist-hospital",
      districtId: "oke-baale",
    });
    const design = getLocationVenueDesign("osun-specialist-hospital", "Green Cross Clinic");
    expect(design.name).toBe("Osun Specialist Hospital");
    expect(resolveVenueScene("osun-specialist-hospital", design)).toBe("specialistHospital");
    expect(resolveVenueScene("osun-veterinary-clinic", design)).toBe("veterinaryClinic");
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

  it("connects every room to both vertical routes with real door openings", () => {
    for (const floor of [0, 1] as const) {
      const approach = floor === 0 ? hospital.lowerApproach : hospital.upperApproach;
      for (const room of hospitalRooms[floor]) {
        expect(hospitalRoute(floor, approach, room.point)?.at(-1), room.label).toEqual(room.point);
        expect(hospitalRoute(floor, room.point, hospital.liftApproach)?.at(-1), room.label).toEqual(
          hospital.liftApproach,
        );
      }
      expect(canWalkInHospital(floor, [hospital.stairX, -5])).toBe(false);
      expect(canWalkInHospital(floor, hospital.liftCabin)).toBe(false);
    }
    expect(hospitalStairPath(0).at(-1)).toEqual([-3.5, hospital.rise, -10]);
    expect(hospitalStairPath(1).at(-1)).toEqual([-3.5, 0, -1.5]);
  });
});
