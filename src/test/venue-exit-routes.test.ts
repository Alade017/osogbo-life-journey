import { describe, expect, it } from "vitest";
import { getLocationVenueDesign, type VenueFixture } from "@/lib/location-venue-designs";
import type { WalkPoint } from "@/game/grid-walk-path";
import { civicServiceNavigation, CIVIC_SERVICE_SPAWN } from "@/game/civic-service-navigation";
import { marketNavigation } from "@/game/market-navigation";
import { retailNavigation } from "@/game/retail-navigation";
import { transitParkNavigation, TRANSIT_PARK_SPAWN } from "@/game/transit-park-navigation";
import { workplaceNavigation, workplaceSpawn } from "@/game/workplace-navigation";

type Navigation = {
  canWalk: (point: WalkPoint) => boolean;
  route: (from: WalkPoint, to: WalkPoint) => WalkPoint[] | null;
  approach: (from: WalkPoint, fixture: VenueFixture) => WalkPoint[] | null;
};

/**
 * Every fixture must be reachable from the entrance, and the player must be able to walk back
 * from where the approach ends to the entrance. The venue's exit button uses that return route.
 */
function expectExitRoutes(
  navigation: Navigation,
  spawn: WalkPoint,
  fixtures: readonly VenueFixture[],
) {
  expect(navigation.canWalk(spawn), "entrance is walkable").toBe(true);
  for (const fixture of fixtures) {
    const approach = navigation.approach(spawn, fixture);
    expect(approach, `approach to ${fixture.label}`).not.toBeNull();
    const standing = approach!.at(-1)!;
    const back = navigation.route(standing, spawn);
    expect(back, `return from ${fixture.label}`).not.toBeNull();
    expect(back!.at(-1), `return from ${fixture.label} ends at entrance`).toEqual(spawn);
    expect(back!.every(navigation.canWalk), `return from ${fixture.label} stays walkable`).toBe(
      true,
    );
  }
}

describe("Oja-Oba market exit routes", () => {
  const fixtures: VenueFixture[] = [
    { id: "produce", label: "Produce", detail: "", kind: "counter", position: [-2.7, -0.5] },
    { id: "shelves", label: "Shelves", detail: "", kind: "shelf", position: [2.7, -0.5] },
    { id: "display", label: "Display", detail: "", kind: "table", position: [0, 0.9] },
    { id: "seats", label: "Seats", detail: "", kind: "seat", position: [0, -2.1] },
  ];

  it("returns from every stall and seat to the entrance", () => {
    expectExitRoutes(marketNavigation(fixtures), [0, 3], fixtures);
  });
});

describe("retail gallery exit routes", () => {
  const fixtures: VenueFixture[] = [
    {
      id: "mall-display",
      label: "Featured display",
      detail: "",
      kind: "display",
      position: [-4.6, 0],
    },
    { id: "mall-shelves", label: "Shop shelves", detail: "", kind: "shelf", position: [4, -4.5] },
    {
      id: "mall-essentials",
      label: "Essentials aisle",
      detail: "",
      kind: "shelf",
      position: [4, -1.3],
    },
    {
      id: "mall-gallery-shop",
      label: "Gallery shop display",
      detail: "",
      kind: "display",
      position: [-4.6, -4.5],
    },
    { id: "mall-seats", label: "Gallery seats", detail: "", kind: "seat", position: [-4.6, 4.5] },
    {
      id: "mall-checkout",
      label: "Checkout counter",
      detail: "",
      kind: "counter",
      position: [4, 3.3],
    },
  ];

  it("returns from every display, shelf, seat and counter to the entrance", () => {
    expectExitRoutes(retailNavigation(fixtures), [0, 6.15], fixtures);
  });
});

describe("civic service exit routes", () => {
  it.each(["civic-court", "community-police"])(
    "%s returns from every fixture to the entrance",
    (slug) => {
      // Staff-only fixtures are blocked for visitors (see civic-service-navigation.test.ts).
      const staffOnly = new Set(["consultation-desk", "records-cabinet", "briefing-table"]);
      const fixtures = getLocationVenueDesign(slug, slug).fixtures.filter(
        (fixture) => !staffOnly.has(fixture.id),
      );
      expectExitRoutes(civicServiceNavigation(fixtures), CIVIC_SERVICE_SPAWN, fixtures);
    },
  );
});

describe("transit park exit routes", () => {
  const fixtures = getLocationVenueDesign("transit-park", "Transit Park").fixtures;

  it("returns from every passenger fixture to the entrance", () => {
    expectExitRoutes(transitParkNavigation(fixtures), TRANSIT_PARK_SPAWN, fixtures);
  });
});

describe("workplace exit routes", () => {
  const fixtures = getLocationVenueDesign("elegance-tech-hub", "Harvest Tech Hub").fixtures;

  it("returns from every workstation fixture to the entrance", () => {
    expectExitRoutes(workplaceNavigation(fixtures), workplaceSpawn, fixtures);
  });
});
