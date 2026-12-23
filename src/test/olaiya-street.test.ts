// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CITY_CENTRE_AREA, NEIGHBORHOOD_AREAS, OLAIYA_SPOTS } from "../game/neighborhood-model";
import { NEIGHBORHOOD_LANDMARKS } from "../data/neighborhoodLocations";
import { findInteractableZone } from "../game/neighborhood-interactions";
import {
  neighborhoodBuildingFootprint,
  neighborhoodDressingFootprint,
  neighborhoodObstacleFootprint,
  neighborhoodWorldHouseFootprintSize,
  olaiyaVulcanizerTireCenterOffset,
} from "../game/neighborhood-geometry";
import { WORLD_SCALE } from "../components/3d/world-theme";
import { dressingCollisionSize } from "../components/3d/props/dressing";

type TownLandmark = { id: string; districtId: string };
const town = JSON.parse(readFileSync(join("src/data/osogbo-town.json"), "utf8")) as {
  landmarks: TownLandmark[];
};
const townOlaiyaIds = town.landmarks
  .filter((landmark) => landmark.districtId === "olaiya" && landmark.id !== "olaiya-central")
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

  it("assigns venue-specific facade variants to existing Olaiya shops", () => {
    const byId = new Map((CITY_CENTRE_AREA.obstacles ?? []).map((item) => [item.id, item]));
    expect(byId.get("olaiya-mini-mart")?.architectureVariant).toBe("market");
    expect(byId.get("olaiya-bank-lobby")?.architectureVariant).toBe("bank");
    expect(byId.get("olaiya-buka")?.architectureVariant).toBe("food");
    expect(byId.get("olaiya-barber")?.architectureVariant).toBe("services");
    expect(byId.get("olaiya-accessory")?.architectureVariant).toBe("market");
  });

  it("keeps Olaiya shop roof and eave overhangs inside their movement footprints", () => {
    const shops = (CITY_CENTRE_AREA.obstacles ?? []).filter((item) => item.kind === "shop");
    expect(shops.length).toBeGreaterThan(0);
    for (const shop of shops) {
      const variant = shop.architectureVariant ?? "services";
      const size = neighborhoodWorldHouseFootprintSize(
        shop.width * WORLD_SCALE.neighborhoodUnit,
        shop.height * WORLD_SCALE.neighborhoodUnit,
        variant,
      );
      expect(size, shop.id).not.toBeNull();
      const widthOverhang = 0.16;
      const depthOverhang = variant === "market" || variant === "food" ? 0.205 : 0.16;
      expect(size!.width + widthOverhang * 2).toBeLessThanOrEqual(
        shop.width * WORLD_SCALE.neighborhoodUnit + 1e-9,
      );
      expect(size!.depth + depthOverhang * 2).toBeLessThanOrEqual(
        shop.height * WORLD_SCALE.neighborhoodUnit + 1e-9,
      );
    }
    expect(neighborhoodWorldHouseFootprintSize(0.2, 0.2, "services")).toBeNull();
    expect(neighborhoodWorldHouseFootprintSize(Number.NaN, 1, "bank")).toBeNull();
  });

  it("keeps the vulcanizer tyre stacks inside the authored landmark footprint", () => {
    const vulcanizer = (CITY_CENTRE_AREA.obstacles ?? []).find(
      (item) => item.id === "olaiya-vulcanizer",
    );
    expect(vulcanizer).toBeDefined();
    const width = vulcanizer!.width * WORLD_SCALE.neighborhoodUnit;
    const depth = vulcanizer!.height * WORLD_SCALE.neighborhoodUnit;
    const offset = olaiyaVulcanizerTireCenterOffset(depth);
    expect(offset).not.toBeNull();
    const tireOuterRadius = 0.27 + 0.085;
    expect(offset! + tireOuterRadius).toBeLessThanOrEqual(depth / 2);
    expect(width * 0.28 + tireOuterRadius).toBeLessThanOrEqual(width / 2);
    expect(olaiyaVulcanizerTireCenterOffset(Number.NaN)).toBeNull();
  });

  it("keeps Olaiya Central as an internal map anchor, not a street venue", () => {
    expect(town.landmarks.some((landmark) => landmark.id === "olaiya-central")).toBe(true);
    expect(spotIds).not.toContain("olaiya-central");
  });

  it.each(spotIds.map((id) => [id] as const))("%s is reached from a road", (id) => {
    expect(onRoad(spotFor(id).accessPoint)).toBe(true);
  });

  it.each(spotIds.map((id) => [id] as const))("%s access point is not inside a building", (id) => {
    expect(insideObstacle(spotFor(id).accessPoint)).toBe(false);
  });

  it("keeps every Olaiya pedestrian approach clear of unrelated obstacles", () => {
    const obstacles = CITY_CENTRE_AREA.obstacles ?? [];
    const paths = CITY_CENTRE_AREA.paths ?? [];
    expect(paths.length).toBe(spotIds.length);

    for (const path of paths) {
      const targetId = path.id.replace(/-pedestrian-approach$/, "");
      const target = obstacles.find((obstacle) => obstacle.id === targetId);
      expect(target, path.id).toBeDefined();

      const footprint = {
        left: Math.min(path.from.x, path.to.x) - path.width / 2,
        top: Math.min(path.from.y, path.to.y) - path.width / 2,
        width: Math.abs(path.to.x - path.from.x) + path.width,
        height: Math.abs(path.to.y - path.from.y) + path.width,
      };

      for (const obstacle of obstacles) {
        if (obstacle.id === targetId) continue;
        expect(
          overlaps(footprint, neighborhoodObstacleFootprint(obstacle)),
          `${path.id} crosses unrelated obstacle ${obstacle.id}`,
        ).toBe(false);
      }
    }
  });

  it("keeps every authored street prop clear of structures, paths and roads", () => {
    const areas = [
      CITY_CENTRE_AREA,
      NEIGHBORHOOD_AREAS["oja-oba"],
      NEIGHBORHOOD_AREAS["fuel-and-go"],
    ];
    for (const area of areas) {
      const dressing = (area.dressing ?? []).map((item) => {
        const footprint = neighborhoodDressingFootprint(
          item,
          WORLD_SCALE.neighborhoodUnit,
          dressingCollisionSize(item.kind),
        );
        expect(footprint, `${area.slug}:${item.id}`).not.toBeNull();
        return { id: item.id, footprint: footprint! };
      });
      const structures = [
        ...(area.obstacles ?? []).map((obstacle) => ({
          id: obstacle.id,
          footprint: neighborhoodObstacleFootprint(obstacle),
        })),
        ...area.objects
          .filter((object) => object.kind !== "npc" && !object.walkIn)
          .map((object) => ({
            id: object.id,
            footprint: neighborhoodBuildingFootprint(object),
          })),
      ];

      for (const item of dressing) {
        for (const structure of structures) {
          expect(
            overlaps(item.footprint, structure.footprint),
            `${area.slug}:${item.id} overlaps structure ${structure.id}`,
          ).toBe(false);
        }
        for (const road of area.roads ?? []) {
          const acrossStart = road.axis === "vertical" ? item.footprint.left : item.footprint.top;
          const acrossEnd =
            road.axis === "vertical"
              ? item.footprint.left + item.footprint.width
              : item.footprint.top + item.footprint.height;
          const alongStart = road.axis === "vertical" ? item.footprint.top : item.footprint.left;
          const alongEnd =
            road.axis === "vertical"
              ? item.footprint.top + item.footprint.height
              : item.footprint.left + item.footprint.width;
          const roadStart = road.start ?? Number.NEGATIVE_INFINITY;
          const roadEnd = road.end ?? Number.POSITIVE_INFINITY;
          const overlapsRoad =
            acrossStart < road.offset + road.width / 2 &&
            acrossEnd > road.offset - road.width / 2 &&
            alongStart < roadEnd &&
            alongEnd > roadStart;
          expect(overlapsRoad, `${area.slug}:${item.id} overlaps road ${road.id}`).toBe(false);
        }
        for (const path of area.paths ?? []) {
          const pathFootprint = {
            left: Math.min(path.from.x, path.to.x) - path.width / 2,
            top: Math.min(path.from.y, path.to.y) - path.width / 2,
            width: Math.abs(path.to.x - path.from.x) + path.width,
            height: Math.abs(path.to.y - path.from.y) + path.width,
          };
          expect(
            overlaps(item.footprint, pathFootprint),
            `${area.slug}:${item.id} overlaps pedestrian path ${path.id}`,
          ).toBe(false);
        }
      }
      for (let index = 0; index < dressing.length; index += 1) {
        for (let other = index + 1; other < dressing.length; other += 1) {
          expect(
            overlaps(dressing[index].footprint, dressing[other].footprint),
            `${area.slug}:${dressing[index].id} overlaps ${dressing[other].id}`,
          ).toBe(false);
        }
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
