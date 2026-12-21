// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CITY_CENTRE_AREA, OLAIYA_SPOTS } from "../game/neighborhood-model";
import { NEIGHBORHOOD_LANDMARKS } from "../data/neighborhoodLocations";
import { findInteractableZone } from "../game/neighborhood-interactions";
import { neighborhoodDressingFootprint } from "../game/neighborhood-geometry";
import { WORLD_SCALE } from "../components/3d/world-theme";

type TownLandmark = { id: string; districtId: string };
const town = JSON.parse(readFileSync(join("src/data/osogbo-town.json"), "utf8")) as {
  landmarks: TownLandmark[];
};
const townOlaiyaIds = town.landmarks
  .filter((landmark) => landmark.districtId === "olaiya")
  .map((landmark) => landmark.id)
  .sort();
const spotIds = Object.keys(OLAIYA_SPOTS).sort();

const ROAD_TOLERANCE = 1;

function spotFor(id: string) {
  const spot = OLAIYA_SPOTS[id];
  if (!spot) throw new Error(`no Olaiya spot for ${id}`);
  return spot;
}

// A point is on a road when it lies within the road's width of its centre line.
function onRoad(point: { x: number; y: number }) {
  return (CITY_CENTRE_AREA.roads ?? []).some((road) => {
    const across = road.axis === "vertical" ? point.x : point.y;
    return Math.abs(across - road.offset) <= road.width / 2 + ROAD_TOLERANCE;
  });
}

function insideObstacle(point: { x: number; y: number }) {
  return (CITY_CENTRE_AREA.obstacles ?? [])
    .filter((o) => o.kind !== "tree")
    .some((o) => Math.abs(point.x - o.x) < o.width / 2 && Math.abs(point.y - o.y) < o.height / 2);
}

function overlaps(
  a: { left: number; top: number; width: number; height: number },
  b: { left: number; top: number; width: number; height: number },
) {
  return (
    a.left < b.left + b.width &&
    a.left + a.width > b.left &&
    a.top < b.top + b.height &&
    a.top + a.height > b.top
  );
}

describe("Olaiya street", () => {
  it("covers Olaiya Junction with the street scene and the standalone Meridian Bank venue", () => {
    expect([...spotIds, "meridian-bank"].sort()).toEqual(townOlaiyaIds);
  });

  it.each(spotIds.map((id) => [id] as const))("%s is reached from a road", (id) => {
    expect(onRoad(spotFor(id).accessPoint)).toBe(true);
  });

  it.each(spotIds.map((id) => [id] as const))("%s access point is not inside a building", (id) => {
    expect(insideObstacle(spotFor(id).accessPoint)).toBe(false);
  });

  it("keeps procedural dressing clear of venues, compounds, trees and other props", () => {
    const dressing = (CITY_CENTRE_AREA.dressing ?? []).map((item) => {
      const footprint = neighborhoodDressingFootprint(item, WORLD_SCALE.neighborhoodUnit);
      expect(footprint, item.id).not.toBeNull();
      return { id: item.id, footprint: footprint! };
    });
    const obstacles = (CITY_CENTRE_AREA.obstacles ?? []).map((obstacle) => ({
      id: obstacle.id,
      footprint: {
        left: obstacle.x - obstacle.width / 2,
        top: obstacle.y - obstacle.height / 2,
        width: obstacle.width,
        height: obstacle.height,
      },
    }));

    for (const item of dressing) {
      for (const obstacle of obstacles) {
        expect(
          overlaps(item.footprint, obstacle.footprint),
          `${item.id} overlaps ${obstacle.id}`,
        ).toBe(false);
      }
    }
    for (let index = 0; index < dressing.length; index += 1) {
      for (let other = index + 1; other < dressing.length; other += 1) {
        expect(
          overlaps(dressing[index].footprint, dressing[other].footprint),
          `${dressing[index].id} overlaps ${dressing[other].id}`,
        ).toBe(false);
      }
    }
  });

  it("renders Olaiya from the procedural game scene without a GLB dependency", () => {
    expect(CITY_CENTRE_AREA.environment).toBeUndefined();
    expect(
      existsSync(join("public/models/environments/neighborhoods/olaiya.glb")),
    ).toBe(false);
    expect(CITY_CENTRE_AREA.obstacles?.filter((item) => item.kind === "compound")).toHaveLength(5);
    expect(
      CITY_CENTRE_AREA.obstacles
        ?.filter((item) => item.kind === "compound")
        .map((item) => item.residentialArchetype),
    ).toEqual(["bungalow", "flat", "duplex", "bungalow", "flat"]);
    expect(CITY_CENTRE_AREA.paths?.filter((path) => path.id.endsWith("-pedestrian-approach"))).toHaveLength(
      spotIds.length,
    );
  });

  it.each(NEIGHBORHOOD_LANDMARKS.map((landmark) => [landmark.id, landmark] as const))(
    "%s map point is its street place",
    (_id, landmark) => {
      const zone = findInteractableZone(landmark.primaryZoneId);
      expect(zone).not.toBeNull();
      expect(landmark.scenePoint).toEqual(zone?.position);
    },
  );
});
