import { expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import {
  canWalkInHub,
  eleganceTechHub,
  hubPassages,
  hubRestroom,
  hubStations,
  routeInHub,
} from "@/game/elegance-tech-hub";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";

it("uses the new display name with the existing map landmark and travel key", () => {
  const { slug, name } = eleganceTechHub;
  const design = getLocationVenueDesign(slug, "Older saved name");
  expect(design.name).toBe(name);
  expect(resolveVenueScene(slug, design, "saved-location")).toBe("eleganceTechHub");
  expect(town.landmarks.find((landmark) => landmark.id === slug)).toMatchObject({
    label: name,
    locationSlug: slug,
  });
});

it("connects the wider showroom and workplace while blocking furnishings and the atrium", () => {
  const { entrance, stairs } = hubPassages;
  expect(routeInHub("forecourt", eleganceTechHub.spawn, entrance.approaches[0])).not.toBeNull();
  expect(routeInHub("showroom", entrance.approaches[1], stairs.approaches[0])).not.toBeNull();
  for (const station of hubStations.showroom) {
    for (const door of [entrance.approaches[1], stairs.approaches[0]]) {
      expect(routeInHub("showroom", door, station.approach), station.label).not.toBeNull();
    }
    expect(canWalkInHub("showroom", [station.x, station.z])).toBe(false);
  }
  for (const station of hubStations.workplace) {
    expect(
      routeInHub("workplace", stairs.approaches[1], station.approach),
      station.label,
    ).not.toBeNull();
    expect(canWalkInHub("workplace", [station.x, station.z])).toBe(false);
  }
  expect(routeInHub("workplace", stairs.approaches[1], hubRestroom)).not.toBeNull();
  expect(canWalkInHub("workplace", [0, 0])).toBe(false);
});
