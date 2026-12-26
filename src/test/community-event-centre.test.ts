import { describe, expect, it } from "vitest";
import {
  canWalkInEventCentre,
  centre,
  centrePlanters,
  centreRoute,
  centrePerformanceSeats,
  centreBanquetTables,
  centreTerraceSeats,
  centreTransition,
  centrePoint,
  centreStops,
  COMMUNITY_EVENT_CENTRE_SLUG,
} from "@/game/community-event-centre";
import town from "@/data/osogbo-town.json";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";

describe("Community Event Centre", () => {
  it("loads the dedicated hall through the existing map destination", () => {
    const pin = town.landmarks.find((item) => item.id === COMMUNITY_EVENT_CENTRE_SLUG);
    const design = getLocationVenueDesign(COMMUNITY_EVENT_CENTRE_SLUG, "Central Church");
    expect(pin?.locationSlug).toBe(COMMUNITY_EVENT_CENTRE_SLUG);
    expect(design.name).toBe("Community Event Centre");
    expect(resolveVenueScene(COMMUNITY_EVENT_CENTRE_SLUG, design, "saved-location")).toBe(
      "communityEventCentre",
    );
  });

  it("connects the plaza spawn and all public stops to the entrance", () => {
    expect(centreRoute("plaza", centre.spawn, centre.outsideDoor)).not.toBeNull();
    for (const { point, id } of centreStops.plaza) {
      expect(centreRoute("plaza", point, centre.outsideDoor), id).not.toBeNull();
    }
    const publicPoints = [
      centre.insideDoor,
      centre.stairFoot,
      ...centreStops.hall.map(({ point }) => point),
    ];
    for (const from of publicPoints) {
      for (const to of publicPoints) expect(centreRoute("hall", from, to)).not.toBeNull();
    }
    for (const { z } of centrePerformanceSeats) {
      expect(centreRoute("hall", centre.insideDoor, [-8.45, z])).not.toBeNull();
    }
  });

  it("climbs to both upstairs areas and reverses the same stair path", () => {
    const ascending = centreTransition("hall", "stairs")!;
    const descending = centreTransition("upper", "stairs")!;
    expect(ascending.path.at(-1)).toEqual(centrePoint(descending.approach, "upper"));
    expect(descending.path.at(-1)).toEqual(centrePoint(ascending.approach, "hall"));
    expect(ascending.path.slice(0, -1)).toEqual(descending.path.slice(0, -1).reverse());
    for (const { point, id } of centreStops.upper) {
      expect(centreRoute("upper", centre.stairLanding, point), id).not.toBeNull();
      expect(centreRoute("upper", point, centre.stairLanding), id).not.toBeNull();
    }
  });

  it("keeps the stage, furniture and planters outside walking paths", () => {
    for (const { x, z } of [
      ...centrePerformanceSeats,
      ...centreBanquetTables,
      centre.stage,
      centre.desk,
      centre.stairs,
    ]) {
      expect(canWalkInEventCentre("hall", [x, z])).toBe(false);
    }
    for (const { x, z } of centrePlanters) {
      expect(canWalkInEventCentre("plaza", [x, z])).toBe(false);
    }
    expect(canWalkInEventCentre("hall", [-11, -13])).toBe(false);
    expect(canWalkInEventCentre("upper", [centre.stairs.x, centre.stairs.z])).toBe(false);
    for (const { x, z } of centreTerraceSeats)
      expect(canWalkInEventCentre("upper", [x, z])).toBe(false);
    expect(canWalkInEventCentre("upper", [8, 3])).toBe(false);
    expect(canWalkInEventCentre("plaza", [0, 11])).toBe(false);
  });
});
