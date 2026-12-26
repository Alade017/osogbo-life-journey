// @vitest-environment node
import { expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import {
  campusAreas,
  campusPassages,
  campusStops,
  routeOnCampus,
  uniosunCampus,
  type CampusArea,
} from "@/game/uniosun-campus";
import { cityDistrictForLocation } from "@/lib/city-world";
import { destinationSceneRoute } from "@/lib/destination-scene-route";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";

it("keeps the campus scene available after retiring the old School of Art map pin", () => {
  const campus = town.landmarks.find(({ id }) => id === uniosunCampus.landmarkId);
  expect(campus).toBeUndefined();
  expect(getLocationVenueDesign(uniosunCampus.slug, "").name).toBe(uniosunCampus.name);
  expect(cityDistrictForLocation(uniosunCampus.slug)).toBe("oke-baale");
  expect(destinationSceneRoute({ slug: uniosunCampus.slug, type: "education" })).toBeNull();
  expect(
    resolveVenueScene(uniosunCampus.slug, getLocationVenueDesign(uniosunCampus.slug, "")),
  ).toBe("uniosunCampus");
});

it("routes from each arrival to every room and exit without walking through furniture", () => {
  const areas = Object.keys(campusAreas) as CampusArea[];
  for (const area of areas) {
    const arrivals = areas.flatMap((source) =>
      campusPassages[source]
        .filter((passage) => passage.to === area)
        .map((passage) => passage.arrival),
    );
    if (area === "grounds") arrivals.push(uniosunCampus.spawn);
    for (const arrival of arrivals) {
      for (const { point, name } of campusStops[area]) {
        expect(routeOnCampus(area, arrival, point), `${area}: ${name}`).not.toBeNull();
      }
      for (const passage of campusPassages[area]) {
        expect(routeOnCampus(area, arrival, passage.from), passage.name).not.toBeNull();
      }
    }
  }
  expect(routeOnCampus("grounds", uniosunCampus.spawn, [0, 6])).toBeNull();
  expect(routeOnCampus("engineeringFirst", uniosunCampus.stairLanding, [9.5, 0])).toBeNull();
});
