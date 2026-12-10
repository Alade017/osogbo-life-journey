import town from "@/data/osogbo-town.json";
import { NEIGHBORHOOD_INTERACTABLE_ZONES } from "./neighborhood-interactions";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";
import { populationSeed, type PopulationIdentity } from "./npc-population";
import type { PopulationDestination } from "./npc-population-movement";

export type PopulationFoodPurpose = "dine" | "ready-to-eat" | "groceries";
export type PopulationFoodFacility = Readonly<{
  id: string;
  label: string;
  destination: PopulationDestination;
  zoneId: string | null;
  purposes: readonly PopulationFoodPurpose[];
  requiresCatalogue: boolean;
}>;

/** Facilities describe potential services, not stock, affordability or confirmed access.
 * Discover authored dining layouts and food-only zones; new food interiors and zones
 * participate automatically. Retail and markets need a matching live food offer.
 */
export function populationFoodFacilities(
  isActive: (slug: string) => boolean,
  zones = NEIGHBORHOOD_INTERACTABLE_ZONES,
): readonly PopulationFoodFacility[] {
  const result: PopulationFoodFacility[] = [];
  for (const landmark of town.landmarks) {
    const slug = landmark.locationSlug;
    if (!slug || !landmark.grid || !isActive(slug)) continue;
    const design = getLocationVenueDesign(slug, slug);
    const kind = resolveVenueScene(slug, design, slug);
    const purposes: PopulationFoodPurpose[] = [];
    if (
      (kind === "food" || kind === "riversideFoodCourt") &&
      design.fixtures.some((fixture) => fixture.kind === "table" || fixture.kind === "seat")
    ) {
      purposes.push("dine", "ready-to-eat");
    } else if (kind === "fuelStation") {
      purposes.push("ready-to-eat", "groceries");
    } else if (
      ["mall", "retail", "market", "fishMarket", "ojaObaMarket"].includes(kind) ||
      landmark.category === "market"
    ) {
      purposes.push("groceries", "ready-to-eat");
    }
    if (!purposes.length) continue;
    result.push({
      id: landmark.id,
      label: design.name,
      destination: {
        kind: "venue",
        districtId: landmark.districtId,
        locationSlug: slug,
        landmarkId: landmark.id,
      },
      zoneId: null,
      purposes,
      requiresCatalogue: true,
    });
  }
  for (const zone of zones) {
    if (!zone.foodOnly || !zone.landmarkId) continue;
    const landmark = town.landmarks.find((item) => item.id === zone.landmarkId);
    if (!landmark?.grid || (landmark.locationSlug && !isActive(landmark.locationSlug))) continue;
    result.push({
      id: landmark.id,
      label: zone.title,
      destination: {
        kind: "district",
        // The Buka scene is authored under the city-centre route alias; NPC ownership
        // uses the canonical Olaiya district ID used by the population roster.
        districtId: zone.venueInterior === "buka" && landmark.districtId === "city-centre"
          ? "olaiya"
          : landmark.districtId,
        locationSlug: null,
        landmarkId: null,
      },
      zoneId: zone.id,
      purposes: zone.venueInterior ? ["dine", "ready-to-eat"] : ["ready-to-eat", "groceries"],
      requiresCatalogue: true,
    });
  }
  return result;
}

/** Selection never interprets a grocery or display prop as an available meal.
 * The caller must provide a real offer/access predicate before executing a purchase.
 */
export function selectPopulationFoodFacility(
  npc: PopulationIdentity,
  facilities: readonly PopulationFoodFacility[],
  purpose: PopulationFoodPurpose,
  available: (facility: PopulationFoodFacility) => boolean,
): PopulationFoodFacility | null {
  if (npc.source !== "generated" || !npc.homeDistrictId) return null;
  const candidates = facilities.filter(
    (facility) => facility.purposes.includes(purpose) && available(facility),
  );
  const local = candidates.filter(
    (facility) => facility.destination.districtId === npc.homeDistrictId,
  );
  const pool = (local.length ? local : candidates).sort((a, b) => a.id.localeCompare(b.id));
  return pool[populationSeed(npc.id + ":food:" + purpose) % pool.length] ?? null;
}
