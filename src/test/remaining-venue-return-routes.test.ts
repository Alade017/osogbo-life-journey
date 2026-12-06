import { describe, expect, it } from "vitest";
import type { WalkPoint } from "@/game/grid-walk-path";
import { FISH_MARKET, fishMarketRoute } from "@/game/fish-market-lot";
import { parkStops, pulsePlayPark, routeInPark } from "@/game/pulse-play-park";
import { compoundFeatures } from "@/game/residential-compound";
import {
  RESIDENTIAL_COMPOUND_SPAWN,
  residentialCompoundNavigation,
} from "@/game/residential-compound-navigation";

describe("Pulse Play Park return routes", () => {
  it.each(parkStops.grounds)("returns from $label on the grounds to the park entrance", (stop) => {
    const back = routeInPark("grounds", stop.point, pulsePlayPark.spawn);
    expect(back, stop.label).not.toBeNull();
    expect(back!.at(-1)).toEqual(pulsePlayPark.spawn);
  });

  it.each(parkStops.pavilion)("returns from $label in the pavilion to its door", (stop) => {
    const back = routeInPark("pavilion", stop.point, pulsePlayPark.insideDoor);
    expect(back, stop.label).not.toBeNull();
    expect(back!.at(-1)).toEqual(pulsePlayPark.insideDoor);
  });

  it("leaves the pavilion through the door onto the grounds", () => {
    const outside = routeInPark("grounds", pulsePlayPark.outsideDoor, pulsePlayPark.spawn);
    expect(outside).not.toBeNull();
    expect(outside!.at(-1)).toEqual(pulsePlayPark.spawn);
  });
});

describe("Fish market return routes", () => {
  it("returns from the porch to the courtyard entrance", () => {
    // Leaving the hall is a direct step from the hall to the porch (the door crossing in
    // FishMarketVenue), so only the outdoor leg needs a route here.
    const courtyard = fishMarketRoute(
      FISH_MARKET.porch as WalkPoint,
      FISH_MARKET.spawn as WalkPoint,
      false,
    );
    expect(courtyard).not.toBeNull();
    expect(courtyard!.at(-1)).toEqual(FISH_MARKET.spawn);
  });
});

describe("Residential compound return routes", () => {
  const navigation = residentialCompoundNavigation();

  it.each(compoundFeatures(true))("returns from $label to the gate", (feature) => {
    const approach = navigation.approach(RESIDENTIAL_COMPOUND_SPAWN, feature.id);
    expect(approach, feature.label).not.toBeNull();
    const back = navigation.route(approach!.at(-1)!, RESIDENTIAL_COMPOUND_SPAWN);
    expect(back, `return from ${feature.label}`).not.toBeNull();
    expect(back!.at(-1)).toEqual(RESIDENTIAL_COMPOUND_SPAWN);
    expect(back!.every(navigation.canWalk)).toBe(true);
  });
});
