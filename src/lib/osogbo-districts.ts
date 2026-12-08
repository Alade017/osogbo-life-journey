import town from "@/data/osogbo-town.json";

export type DistrictGridArea = { x: number; z: number; width: number; depth: number };
export type DistrictFootprint = {
  gridArea: DistrictGridArea;
  additionalGridAreas?: readonly DistrictGridArea[];
};

export function districtAreas(district: DistrictFootprint): readonly DistrictGridArea[] {
  return [district.gridArea, ...(district.additionalGridAreas ?? [])];
}

export function districtContainsCell(district: DistrictFootprint, x: number, z: number) {
  return districtAreas(district).some(
    (area) => x >= area.x && x < area.x + area.width && z >= area.z && z < area.z + area.depth,
  );
}

const landmarkDistricts = new Map(town.landmarks.map(({ id, districtId }) => [id, districtId]));
const locationDistricts = new Map(
  town.landmarks.flatMap(({ locationSlug, districtId }) =>
    locationSlug ? [[locationSlug, districtId] as const] : [],
  ),
);

export function osogboDistrictForPlace(landmarkId: string, locationSlug = landmarkId) {
  return landmarkDistricts.get(landmarkId) ?? locationDistricts.get(locationSlug);
}

export const OLAIYA_LOCATION = { slug: "city-centre", name: "Olaiya Junction" } as const;

const legacyDistrictIds: Readonly<Record<string, string>> = {
  "central-crossing": "olaiya",
  "market-quarter": "oja-oba",
  "civic-quarter": "abere-ring-road",
  "commerce-quarter": "ogo-oluwa",
  "garden-quarter": "ogo-oluwa",
  "learning-quarter": "ota-efun-testing-ground",
  "open-fields": "ota-efun-testing-ground",
  "transit-quarter": "old-garage",
  "river-quarter": "riverside",
  "south-quarter": "isale-aro",
  "east-gate": "oke-fia",
  ataoja: "oja-oba",
  "aleku-wodo": "oke-baale",
};

/** Legacy quarter keys identify old district groupings, not new travel destinations. */
export function isLegacyQuarterDestination(slug: string): boolean {
  return slug.endsWith("-quarter") && Object.hasOwn(legacyDistrictIds, slug);
}

export function resolveOsogboDistrictId(
  districtId: string,
  landmarkId: string,
  locationSlug: string,
) {
  return (
    osogboDistrictForPlace(landmarkId, locationSlug) ?? legacyDistrictIds[districtId] ?? districtId
  );
}
