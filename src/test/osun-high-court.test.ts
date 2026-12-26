import { describe, expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import {
  canWalkAtCourt,
  court,
  courtFixtures,
  courtPoint,
  courtRoute,
  courtTransition,
  type CourtArea,
} from "@/game/osun-high-court";
import type { WalkPoint } from "@/game/grid-walk-path";
import { normalizeCityLocation } from "@/lib/location-service";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { osunHighCourt } from "@/lib/osun-high-court-location";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";

describe("Osun High Court", () => {
  it("renames the existing destination without changing its travel identity", () => {
    const venue = getLocationVenueDesign(osunHighCourt.slug, "Civic Court");
    const pin = town.landmarks.find((place) => place.id === osunHighCourt.slug);
    const location = normalizeCityLocation({
      id: "saved-court-id",
      slug: osunHighCourt.slug,
      name: "Civic Court",
      type: "civic",
      description: "Old description",
      latitude: null,
      longitude: null,
      icon: "landmark",
      image_url: null,
      is_active: true,
      interaction_radius_m: 40,
      level_required: 1,
      metadata: {},
    });
    expect(venue.name).toBe(osunHighCourt.name);
    expect(resolveVenueScene(osunHighCourt.slug, venue, location.id)).toBe("osunHighCourt");
    expect(pin).toMatchObject({ label: osunHighCourt.name, locationSlug: osunHighCourt.slug });
    expect(pin?.actions?.map(({ id }) => id)).toContain("court-ask-clerk");
    expect(location).toMatchObject({
      id: "saved-court-id",
      slug: "civic-court",
      name: osunHighCourt.name,
    });
  });

  it.each<[CourtArea, WalkPoint]>([
    ["courtyard", court.spawn],
    ["ground", court.insideDoor],
    ["upper", court.stairLanding],
  ])("makes every public destination reachable in the %s", (area, origin) => {
    for (const { id, approach } of courtFixtures[area]) {
      if (!approach) continue;
      const path = courtRoute(area, origin, approach);
      expect(path, id).not.toBeNull();
      expect(
        path?.every((point) => canWalkAtCourt(area, point)),
        id,
      ).toBe(true);
    }
  });

  it("connects the entrance and staircase in both directions", () => {
    const entering = courtTransition("courtyard", "entrance")!;
    const leaving = courtTransition("ground", "entrance")!;
    const upstairs = courtTransition("ground", "stairs")!;
    const downstairs = courtTransition("upper", "stairs")!;
    expect(courtRoute("courtyard", court.spawn, entering.approach)).not.toBeNull();
    expect(courtRoute("ground", court.insideDoor, upstairs.approach)).not.toBeNull();
    expect(entering.path.at(-1)).toEqual(courtPoint("ground", leaving.approach));
    expect(leaving.path.at(-1)).toEqual(courtPoint("courtyard", entering.approach));
    expect(upstairs.path.at(-1)).toEqual(courtPoint("upper", downstairs.approach));
    expect(downstairs.path.at(-1)).toEqual(courtPoint("ground", upstairs.approach));
    expect(upstairs.path.slice(0, -1)).toEqual(downstairs.path.slice(0, -1).reverse());
  });

  it("keeps private chambers, registry storage and the court benches behind the rail inaccessible", () => {
    expect(courtRoute("ground", court.insideDoor, [court.archives.x, court.archives.z])).toBeNull();
    expect(
      courtRoute("upper", court.stairLanding, [court.chambers.x, court.chambers.z]),
    ).toBeNull();
    expect(courtRoute("ground", court.insideDoor, [court.stairs.x, court.stairs.z])).toBeNull();
    expect(courtRoute("upper", court.stairLanding, [-7.5, -12])).toBeNull();
    expect(courtRoute("courtyard", court.spawn, [court.island.x, court.island.z])).toBeNull();
  });
});
