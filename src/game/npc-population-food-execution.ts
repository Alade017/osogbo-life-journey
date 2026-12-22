import type { PopulationRuntime } from "./npc-population-runtime";
import type { PopulationRoadAccess } from "./npc-population-road-access";
import type { PopulationScenePortal } from "./npc-population-portal";
import type { PopulationFoodFacility } from "./npc-population-food";
import type { PopulationFoodCatalogueRow, PopulationFoodShopAccess } from "./npc-population-food-catalogue";
import type { PopulationVenueExecution } from "./npc-population-scene";
import { confirmPopulationVenueArrival, samePopulationScene, sameVenueExecution } from "./npc-population-scene";
import { runtimeNpcFoodPurchase } from "./npc-population-commands";
import type { WalkPoint } from "./grid-walk-path";

/** Logical boundary for initial local population placement only. Road frontage is
 * not proof of a continuous exterior-to-interior journey. Ambiguous landmarks fail closed.
 */
export function foodPopulationPortal(
  facility: PopulationFoodFacility,
  roads: readonly PopulationRoadAccess[],
  entry: WalkPoint,
  canWalk: (point: WalkPoint) => boolean,
): PopulationScenePortal | null {
  const scene = facility.destination;
  if (facility.zoneId || scene.kind !== "venue" || !facility.purposes.includes("dine") || !canWalk(entry)) return null;
  const matches = roads.filter((road) => road.landmarkId === scene.landmarkId &&
    road.locationSlug === scene.locationSlug && road.districtId === scene.districtId);
  const match = matches.length === 1 ? matches[0] : undefined;
  const approach = match?.neighborhoodApproachVerified ? match.neighborhoodApproach : null;
  if (!match || !approach) return null;
  return {
    exterior: {
      destination: { kind: "district", districtId: scene.districtId, locationSlug: null, landmarkId: null },
      accessCell: approach.exteriorRoadCell,
    },
    exteriorApproach: approach,
    interior: scene,
    entry,
    exit: entry,
  };
}

/** Dedicated food venue only: sub-building zones need explicit storefront mapping. */
export function foodVenueShopAccess(
  facility: PopulationFoodFacility,
  locationId: string,
  rows: readonly PopulationFoodCatalogueRow[],
): PopulationFoodShopAccess | null {
  if (!locationId || facility.zoneId || !facility.purposes.includes("dine")) return null;
  const shopIds = [...new Set(rows.filter((row) => row.shop?.location_id === locationId)
    .map((row) => row.shop!.id))];
  return shopIds.length ? { facility, locationId, shopIds } : null;
}

/** One purchase per meal intention; actual actor position must match the stored
 * assignment. Existing consumables take priority over another purchase.
 */
export function purchaseAtPopulationDiningStation(
  state: PopulationRuntime,
  execution: PopulationVenueExecution,
  access: PopulationFoodShopAccess,
  rows: readonly PopulationFoodCatalogueRow[],
  position: WalkPoint,
  stationAvailable: boolean,
  observedMinute: number,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === execution.assignment.npcId);
  const current = agent?.venueExecution;
  const decision = agent?.effectiveDecision;
  if (!agent || !current || current.startedAt === null || current.activity !== "eat" ||
      decision?.activity !== "eat" || !sameVenueExecution(current, execution) ||
      !samePopulationScene(current.scene, access.facility.destination) ||
      agent.foodInventory?.some((item) => item.preparation === "consumable" && Number.isSafeInteger(item.quantity) && item.quantity > 0 &&
        !!item.mealEffect && Number.isInteger(item.mealEffect.durationMinutes) && item.mealEffect.durationMinutes >= 1 &&
        item.mealEffect.durationMinutes <= 60 && Number.isInteger(item.mealEffect.hungerRestore) &&
        item.mealEffect.hungerRestore > 0 && item.mealEffect.hungerRestore <= 100)) return state;
  const confirmed = confirmPopulationVenueArrival(current, agent, position, state.time, stationAvailable);
  if (!confirmed || confirmed.startedAt === null ||
      Math.hypot(position[0]-current.assignment.target[0],position[1]-current.assignment.target[1])>0.15) return state;
  const purchaseId = JSON.stringify([agent.identity.id, "meal", decision.startedAt]);
  return runtimeNpcFoodPurchase(state, agent.identity.id, access, rows, "dine", purchaseId, {
    facilityId: access.facility.id, minute: observedMinute, arrived: true, stationAvailable,
  }).state;
}
