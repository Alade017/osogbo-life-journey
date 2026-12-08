import {
  DISTRICT_MAX_SIZE_M,
  DISTRICT_MIN_SIZE_M,
  DISTRICT_SLUGS,
  fillLots,
  fillSpares,
  fillYards,
  insideDistrict,
  overlaps,
  roadRect,
  scatterTrees,
  type DistrictLayout,
  type DistrictRect,
} from "./district-layout";

export type DistrictBlueprint = Pick<
  DistrictLayout,
  "slug" | "name" | "sizeM" | "roads" | "places" | "doors" | "exits"
> & {
  vegetation: { spacing: number; limit: number };
  buildings?: { spacing: number; width: number; depth: number; commercialRadius: number };
};

export function validateDistrictBlueprint(blueprint: DistrictBlueprint): void {
  const { slug, sizeM, roads, places, doors, exits, vegetation } = blueprint;
  const fail = (message: string): never => {
    throw new Error(`${slug}: ${message}`);
  };
  if (!DISTRICT_SLUGS.includes(slug) || !blueprint.name.trim()) fail("Invalid district identity");
  if (!Number.isFinite(sizeM) || sizeM < DISTRICT_MIN_SIZE_M || sizeM > DISTRICT_MAX_SIZE_M) {
    fail("Invalid district size");
  }
  if (!Number.isFinite(vegetation.spacing) || vegetation.spacing < 1 ||
      !Number.isSafeInteger(vegetation.limit) || vegetation.limit < 0) {
    fail("Invalid vegetation configuration");
  }
  const buildings = blueprint.buildings;
  if (buildings && (!Object.values(buildings).every(Number.isFinite) ||
      buildings.spacing < 12 || buildings.width <= 0 || buildings.depth <= 0 ||
      Math.max(buildings.width, buildings.depth) + 4 > buildings.spacing ||
      buildings.commercialRadius < 0)) fail("Invalid building configuration");
  const ids = [...roads, ...places, ...doors, ...exits].map(({ id }) => id);
  if (ids.some((id) => !id.trim()) || new Set(ids).size !== ids.length) fail("Invalid or duplicate element ID");
  if (!roads.some((road) => road.axis === "horizontal") ||
      !roads.some((road) => road.axis === "vertical")) fail("Missing connected road axes");
  for (const road of roads) {
    if (!Number.isFinite(road.offsetM) || !Number.isFinite(road.widthM) || road.widthM <= 0 ||
        !insideDistrict(roadRect(road, sizeM), sizeM)) fail(`Invalid road ${road.id}`);
  }
  const roadBounds = roads.map((road) => roadRect(road, sizeM));
  const solids = [...places, ...doors];
  for (const [index, rect] of solids.entries()) {
    if (![rect.x, rect.z, rect.w, rect.d].every(Number.isFinite) ||
        rect.w <= 0 || rect.d <= 0 || !insideDistrict(rect, sizeM)) fail(`Invalid footprint ${rect.id}`);
    if (roadBounds.some((road) => overlaps(rect, road))) fail(`Footprint blocks road: ${rect.id}`);
    if (solids.slice(0, index).some((other) => overlaps(rect, other))) fail(`Overlapping footprint: ${rect.id}`);
  }
  const onRoad = (point: { x: number; z: number }) =>
    roadBounds.some((road) =>
      Math.abs(point.x - road.x) <= road.w / 2 && Math.abs(point.z - road.z) <= road.d / 2,
    );
  for (const place of places) {
    if (!onRoad(place.access)) fail(`Invalid access point: ${place.id}`);
  }
  for (const exit of exits) {
    if (!DISTRICT_SLUGS.includes(exit.toDistrict) || exit.toDistrict === slug ||
        !Number.isFinite(exit.offsetM) || Math.abs(exit.offsetM) >= sizeM / 2) fail(`Invalid exit: ${exit.id}`);
    const axis = exit.edge === "north" || exit.edge === "south" ? "vertical" : "horizontal";
    if (!roads.some((road) => road.axis === axis && Math.abs(road.offsetM - exit.offsetM) < road.widthM / 2)) {
      fail(`Exit is not on a road: ${exit.id}`);
    }
  }
}

/** Build deterministic scenery from reviewed district-specific road and landmark data. */
export function createDistrictLayout(blueprint: DistrictBlueprint): DistrictLayout {
  validateDistrictBlueprint(blueprint);
  const { vegetation, buildings, ...layout } = blueprint;
  const { sizeM, roads, places, doors } = layout;
  const lots = fillLots(sizeM, roads, places, doors, buildings?.spacing, buildings?.width, buildings?.depth, buildings?.commercialRadius);
  const fenced = fillYards(sizeM, roads, places, doors, lots, buildings?.spacing);
  const spares = fillSpares(sizeM, roads, places, doors, lots, fenced, buildings?.spacing);
  const yards = [...fenced, ...spares];
  const occupied: DistrictRect[] = [...places, ...doors, ...lots, ...yards];
  const trees = scatterTrees(sizeM, roads, occupied, yards, vegetation.spacing, vegetation.limit)
    .filter(({ x, z }) => insideDistrict({ x, z, w: 2, d: 2 }, sizeM));
  return { ...layout, lots, yards, trees };
}
