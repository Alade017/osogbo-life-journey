import type { DistrictLayout, DistrictSlug } from "./district-layout";

export type NamedDistrictStreet = Readonly<{
  id: string;
  name: string;
  district: DistrictSlug;
}>;

/** Named streets are not destinations or landmarks. Physical alignment belongs to the blueprint. */
const namedStreets: readonly NamedDistrictStreet[] = [
  { id: "baruwa-street", name: "Baruwa Street", district: "ogo-oluwa" },
];

export function namedDistrictStreets(slug: DistrictSlug): readonly NamedDistrictStreet[] {
  return namedStreets.filter((street) => street.district === slug);
}

export function resolveDistrictStreet(layout: DistrictLayout, streetId: string) {
  const street = namedDistrictStreets(layout.slug).find((entry) => entry.id === streetId);
  if (!street) return null;
  const road = layout.roads.find((entry) => entry.id === street.id);
  return { street, road: road ?? null };
}
