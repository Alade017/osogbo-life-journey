import { describe, expect, it } from "vitest";
import { MAP_LANDMARK_LOCATION_SLUG } from "@/components/map/map-location-links";
import {
  canWalkInTerminal,
  EAST_TRANSIT_TERMINAL_SLUG,
  terminal,
  terminalBays,
  terminalRoute,
  terminalStops,
} from "@/game/east-transit-terminal";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";

describe("East Transit Terminal", () => {
  it("uses its own scene on the existing map route", () => {
    const slug = EAST_TRANSIT_TERMINAL_SLUG;
    expect(MAP_LANDMARK_LOCATION_SLUG[slug]).toBe(slug);
    expect(resolveVenueScene(slug, getLocationVenueDesign(slug, "East Transit Terminal"))).toBe(
      "eastTransitTerminal",
    );
    expect(
      resolveVenueScene("transit-park", getLocationVenueDesign("transit-park", "Transit Park")),
    ).toBe("transport");
  });

  it("connects the forecourt entrances and numbered bays without walking through buses", () => {
    expect(terminalRoute("forecourt", terminal.spawn, terminal.outsideDoor)?.at(-1)).toEqual(
      terminal.outsideDoor,
    );
    for (const stop of terminalStops.forecourt) {
      expect(terminalRoute("forecourt", terminal.spawn, stop.approach)?.at(-1), stop.label).toEqual(
        stop.approach,
      );
      expect(
        terminalRoute("forecourt", stop.approach, terminal.outsideDoor)?.at(-1),
        stop.label,
      ).toEqual(terminal.outsideDoor);
    }
    for (const { x, z } of terminalBays) {
      expect(canWalkInTerminal("forecourt", [x, z])).toBe(false);
    }
  });

  it("connects the hall stops and keeps the dispatch desk and doorway out of floor pathfinding", () => {
    for (const stop of terminalStops.hall) {
      expect(terminalRoute("hall", terminal.insideDoor, stop.approach)?.at(-1), stop.label).toEqual(
        stop.approach,
      );
    }
    expect(canWalkInTerminal("hall", [7.5, -15.35])).toBe(false);
    expect(terminalRoute("forecourt", terminal.outsideDoor, terminal.insideDoor)).toBeNull();
    expect(terminalRoute("hall", terminal.insideDoor, terminal.outsideDoor)).toBeNull();
  });
});
