import { describe, expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import {
  canWalkInPark,
  parkFeatures,
  parkStops,
  pulsePlayPark,
  routeInPark,
} from "@/game/pulse-play-park";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";

describe("Pulse Play Park", () => {
  it("uses the new name on the existing map destination and retains football", () => {
    const landmark = town.landmarks.find((place) => place.locationSlug === pulsePlayPark.slug);
    expect(landmark?.label).toBe(pulsePlayPark.name);
    expect(
      landmark?.actions?.some((action) => action.id === "neighborhood-play-park-football"),
    ).toBe(true);
    const venue = getLocationVenueDesign(pulsePlayPark.slug, "");
    expect(venue.name).toBe(pulsePlayPark.name);
    expect(resolveVenueScene(pulsePlayPark.slug, venue)).toBe("pulsePlayPark");
  });

  it("connects the park play areas and pavilion entry while avoiding fixtures", () => {
    expect(routeInPark("grounds", pulsePlayPark.spawn, pulsePlayPark.outsideDoor)?.at(-1)).toEqual(
      pulsePlayPark.outsideDoor,
    );
    for (const stop of parkStops.grounds) {
      expect(routeInPark("grounds", pulsePlayPark.spawn, stop.point)?.at(-1), stop.label).toEqual(
        stop.point,
      );
      expect(
        routeInPark("grounds", stop.point, pulsePlayPark.outsideDoor)?.at(-1),
        stop.label,
      ).toEqual(pulsePlayPark.outsideDoor);
    }
    for (const stop of parkStops.pavilion) {
      expect(
        routeInPark("pavilion", pulsePlayPark.insideDoor, stop.point)?.at(-1),
        stop.label,
      ).toEqual(stop.point);
    }
    expect(canWalkInPark("grounds", [parkFeatures.towers.x, parkFeatures.towers.z])).toBe(false);
    expect(canWalkInPark("pavilion", [parkFeatures.counter.x, parkFeatures.counter.z])).toBe(false);
    expect(routeInPark("grounds", pulsePlayPark.outsideDoor, pulsePlayPark.insideDoor)).toBeNull();
  });
});
