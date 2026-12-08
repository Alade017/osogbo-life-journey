import townData from "@/data/osogbo-town.json";
import { DISTRICT_SLUGS, type DistrictLayout, type DistrictSlug } from "./district-layout";
import { OLAIYA_JUNCTION } from "./olaiya-junction";
import { okeFiaDistrictLayout, ojaObaDistrictLayout } from "./market-and-roundabout-layouts";

type TownDistrict = (typeof townData.districts)[number];

export type DistrictRegistration = Readonly<{
  slug: DistrictSlug;
  mapId: string;
  name: string;
  description: string;
  mapShape: readonly (readonly number[])[];
  layout: DistrictLayout | null;
}>;

// The map and standalone district renderer use different identifiers for Olaiya.
// Keep this compatibility mapping here rather than duplicating it in consumers.
const MAP_ID_ALIASES: Partial<Record<DistrictSlug, string>> = {
  "olaiya-junction": "olaiya",
};

const authoredLayouts: Partial<Record<DistrictSlug, () => DistrictLayout>> = {
  "olaiya-junction": () => OLAIYA_JUNCTION,
  "oke-fia": okeFiaDistrictLayout,
  "oja-oba": ojaObaDistrictLayout,
};

export function districtMapId(slug: DistrictSlug): string {
  return MAP_ID_ALIASES[slug] ?? slug;
}

export function districtSlugForMapId(id: string): DistrictSlug | null {
  return DISTRICT_SLUGS.find((slug) => districtMapId(slug) === id) ?? null;
}

function requireMapDistrict(slug: DistrictSlug): TownDistrict {
  const id = districtMapId(slug);
  const matches = townData.districts.filter((district) => district.id === id);
  if (matches.length !== 1) throw new Error(`Expected one map district for ${slug}`);
  return matches[0]!;
}

export function districtRegistration(slug: DistrictSlug): DistrictRegistration {
  const mapDistrict = requireMapDistrict(slug);
  const layout = authoredLayouts[slug]?.() ?? null;
  if (layout && layout.slug !== slug) throw new Error(`Mismatched district layout: ${slug}`);
  return {
    slug,
    mapId: mapDistrict.id,
    name: mapDistrict.name,
    description: mapDistrict.description,
    mapShape: mapDistrict.shape,
    layout,
  };
}

export function registeredDistricts(): readonly DistrictRegistration[] {
  return DISTRICT_SLUGS.map(districtRegistration);
}

/** Resolve the district from a confirmed location slug, never from a UI-selected destination.
 * Ambiguous map ownership is intentionally left unresolved.
 */
export function districtSlugForLocation(locationSlug: string): DistrictSlug | null {
  const owners = new Set(
    townData.landmarks
      .filter((landmark) => landmark.locationSlug === locationSlug)
      .map((landmark) => landmark.districtId),
  );
  if (owners.size !== 1) return null;
  const mapId = [...owners][0];
  return mapId === undefined ? null : districtSlugForMapId(mapId);
}
