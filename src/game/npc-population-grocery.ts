import { ojaObaSectors, ojaObaStalls } from "./oja-oba-market";
import { populationFoodFacilities } from "./npc-population-food";
import { explicitFoodShopAccess } from "./npc-population-food-local-access";
import { populationFoodOffers, type PopulationFoodCatalogueRow } from "./npc-population-food-catalogue";
import { confirmPopulationVenueArrival, samePopulationScene, sameVenueExecution, type PopulationVenueExecution } from "./npc-population-scene";
import { runtimeNpcFoodPurchase } from "./npc-population-commands";
import type { PopulationRuntime } from "./npc-population-runtime";
import type { WalkPoint } from "./grid-walk-path";

/** Only real produce and staples fixtures qualify for grocery shopping. */
export function ojaObaGroceryShopSlug(fixtureId: string): string | null {
  const stall = ojaObaStalls.find((item) => item.id === fixtureId);
  return stall && (stall.sector === "produce" || stall.sector === "staples")
    ? ojaObaSectors[stall.sector].shopSlug : null;
}

/** Scene adapter verifies exact fixture, current minute and real arrival. Never
 * purchase from a fashion/household stall or from a different location's shop. */
export function purchaseAtOjaObaGroceryStall(
  state: PopulationRuntime,
  execution: PopulationVenueExecution,
  locationId: string,
  rows: readonly PopulationFoodCatalogueRow[],
  position: WalkPoint,
  stationAvailable: boolean,
  observedMinute: number,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === execution.assignment.npcId);
  const current = agent?.venueExecution;
  const decision = agent?.effectiveDecision;
  const now = (state.time.day - 1) * 1440 + state.time.hour * 60 + state.time.minute;
  if (!agent || agent.identity.source !== "generated" ||
      !current || current.startedAt === null || current.activity !== "shop" ||
      decision?.activity !== "shop" || current.decisionMinute !== decision.startedAt ||
      observedMinute !== now || current.scene.locationSlug !== "oja-oba" ||
      !sameVenueExecution(current, execution)) return state;
  const slug = ojaObaGroceryShopSlug(current.assignment.fixtureId);
  if (!slug) return state;
  const facility = populationFoodFacilities((value) => value === current.scene.locationSlug)
    .find((item) => samePopulationScene(item.destination, current.scene));
  if (!facility) return state;
  const access = explicitFoodShopAccess(facility, locationId, slug, rows);
  const confirmed = confirmPopulationVenueArrival(current, agent, position, state.time, stationAvailable);
  if (!access || !confirmed || confirmed.startedAt === null ||
      !populationFoodOffers(agent, access, rows, "groceries", state.time.hour).length) return state;
  return runtimeNpcFoodPurchase(state, agent.identity.id, access, rows, "groceries",
    JSON.stringify([agent.identity.id, "groceries", decision.startedAt]), {
      facilityId: facility.id, minute: observedMinute, arrived: true, stationAvailable,
    }).state;
}
