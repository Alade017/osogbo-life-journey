import { describe, expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import {
  canWalkInPark,
  parkFeatures,
  parkStops,
  freedomPark,
  routeInPark,
} from "@/game/freedom-park";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";

describe("Freedom Park", () => {
  it("uses the canonical map destination, district owner and playground action", () => {
    const landmark = town.landmarks.find((place) => place.locationSlug === freedomPark.slug);
    expect(landmark?.id).toBe("freedom-park");
    expect(landmark?.districtId).toBe("old-garage");
    expect(landmark?.grid).toEqual({ x: 4, z: 11 });
    expect(town.grid.buildings.find((building) => building.placeId === landmark?.id)).toMatchObject({ x: 4, z: 11 });
    expect(landmark?.label).toBe(freedomPark.name);
    expect(
      landmark?.actions?.some((action) => action.id === "freedom-park-play"),
    ).toBe(true);
    expect(landmark?.actions?.some((action) => action.id === "neighborhood-play-park-football")).toBe(false);
    const venue = getLocationVenueDesign(freedomPark.slug, "");
    expect(venue.name).toBe(freedomPark.name);
    expect(resolveVenueScene(freedomPark.slug, venue)).toBe("freedomPark");
  });

  it("connects the park play areas and pavilion entry while avoiding fixtures", () => {
    expect(canWalkInPark("grounds", freedomPark.spawn)).toBe(true);
    expect(routeInPark("grounds", freedomPark.spawn, freedomPark.outsideDoor)?.at(-1)).toEqual(
      freedomPark.outsideDoor,
    );
    for (const stop of parkStops.grounds) {
      expect(routeInPark("grounds", freedomPark.spawn, stop.point)?.at(-1), stop.label).toEqual(
        stop.point,
      );
      expect(
        routeInPark("grounds", stop.point, freedomPark.outsideDoor)?.at(-1),
        stop.label,
      ).toEqual(freedomPark.outsideDoor);
      expect(
        routeInPark("grounds", stop.point, freedomPark.spawn)?.at(-1),
        `${stop.label} to Old Garage gate`,
      ).toEqual(freedomPark.spawn);
    }
    for (const stop of parkStops.pavilion) {
      expect(
        routeInPark("pavilion", freedomPark.insideDoor, stop.point)?.at(-1),
        stop.label,
      ).toEqual(stop.point);
    }
    expect(canWalkInPark("grounds", [parkFeatures.towers.x, parkFeatures.towers.z])).toBe(false);
    expect(canWalkInPark("pavilion", [parkFeatures.counter.x, parkFeatures.counter.z])).toBe(false);
    expect(routeInPark("grounds", freedomPark.outsideDoor, freedomPark.insideDoor)).toBeNull();
  });
});
