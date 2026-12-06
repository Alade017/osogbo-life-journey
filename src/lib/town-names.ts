import town from "@/data/osogbo-town.json";

/**
 * Display name for a location slug, read from the town layout so names cannot drift from the map.
 * A district id wins over a landmark that shares its slug: `oja-oba` reads "Oja-Oba", not the
 * landmark "Oja-Oba Market".
 */
export function townNameForSlug(slug: string): string | null {
  const district = town.districts.find((item) => item.id === slug);
  if (district) return district.name;
  return town.landmarks.find((item) => item.locationSlug === slug)?.label ?? null;
}
