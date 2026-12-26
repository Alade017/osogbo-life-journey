// @vitest-environment node
import { describe, expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import { civicHq, civicRoles, hqStops, routeInHq, type HqArea } from "@/game/oke-baale-hq";
import { destinationSceneRoute } from "@/lib/destination-scene-route";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";

const starts = {
  forecourt: civicHq.spawn,
  registry: civicHq.vestibule,
  council: civicHq.stairLanding,
};

describe("Oke-Baale Local Government HQ", () => {
  it("opens the HQ scene using the existing map destination", () => {
    const landmark = town.landmarks.find(({ id }) => id === "oke-baale-local-government-hq");
    expect(landmark?.locationSlug).toBe(civicHq.slug);
    expect(destinationSceneRoute({ slug: civicHq.slug, type: "government" })).toBeNull();
    expect(
      resolveVenueScene(civicHq.slug, getLocationVenueDesign(civicHq.slug, civicHq.name)),
    ).toBe("civicHq");
  });

  it("connects both sides of the entry and staircase to the walkable areas", () => {
    expect(routeInHq("forecourt", starts.forecourt, civicHq.entry)).not.toBeNull();
    expect(routeInHq("registry", starts.registry, civicHq.stairFoot)).not.toBeNull();
    expect(routeInHq("council", starts.council, [9.5, 0])).toBeNull();
    expect(routeInHq("registry", starts.registry, [-7.5, -5.75])).toBeNull();
    expect(routeInHq("forecourt", starts.forecourt, [0, 0])).toBeNull();
  });

  it("keeps every municipal task stop reachable from its area's arrival point", () => {
    const allStops = Object.values(hqStops).flat();
    for (const role of civicRoles) {
      for (const id of role.stops)
        expect(
          allStops.some((stop) => stop.id === id),
          id,
        ).toBe(true);
    }
    for (const area of Object.keys(hqStops) as HqArea[]) {
      for (const stop of hqStops[area]) {
        expect(routeInHq(area, starts[area], stop.point), stop.label).not.toBeNull();
      }
    }
  });
});
