import { ojaObaSectors, ojaObaStalls } from "./oja-oba-market";
import { populationFoodFacilities } from "./npc-population-food";
import { explicitFoodShopAccess } from "./npc-population-food-local-access";
import { populationFoodOffers, type PopulationFoodCatalogueRow } from "./npc-population-food-catalogue";
import { confirmPopulationVenueArrival, samePopulationScene, sameVenueExecution, type PopulationVenueExecution } from "./npc-population-scene";
import { runtimeNpcFoodPurchase, runtimeNpcCataloguePurchase } from "./npc-population-commands";
import { isDiningItem } from "@/lib/food-venue";
import { npcEssentialReserve } from "./npc-population-economy";
import { purchaseTotal } from "@/lib/economy-service";
import type { PopulationRuntime } from "./npc-population-runtime";
import type { WalkPoint } from "./grid-walk-path";

/** Only real produce and staples fixtures qualify for grocery shopping. */
export function ojaObaGroceryShopSlug(fixtureId: string): string | null {
  const stall = ojaObaStalls.find((item) => item.id === fixtureId);
  return stall && (stall.sector === "produce" || stall.sector === "staples")
    ? ojaObaSectors[stall.sector].shopSlug : null;
}

/** Purchase household/textile goods only from their matching authored Oja-Oba stall.
 * The purchase is recorded in NPC inventory, not player inventory.
 */
export function purchaseAtOjaObaNonFoodStall(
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
  const stall = ojaObaStalls.find((item) => item.id === execution.assignment.fixtureId);
  if (!agent || agent.identity.source !== "generated" || !stall ||
      (stall.sector !== "household" && stall.sector !== "textiles") ||
      !current || current.startedAt === null || current.activity !== "shop" ||
      decision?.activity !== "shop" || current.decisionMinute !== decision.startedAt ||
      observedMinute !== now || current.scene.locationSlug !== "oja-oba" ||
      !sameVenueExecution(current, execution)) return state;
  const shopSlug = ojaObaSectors[stall.sector].shopSlug;
  const confirmed = confirmPopulationVenueArrival(current, agent, position, state.time, stationAvailable);
  if (!confirmed || confirmed.startedAt === null) return state;
  const availableCash = Math.max(0, agent.budget.cash - npcEssentialReserve());
  const candidates = rows.flatMap((row) => {
    const item = row.item;
    if (!row.is_available || !item || !row.shop ||
        row.shop.location_id !== locationId || row.shop.slug !== shopSlug ||
        isDiningItem(item) || !row.shop.is_open ||
        !Number.isSafeInteger(row.minimum_quantity) || row.minimum_quantity < 1 ||
        (row.stock !== null && row.stock < row.minimum_quantity)) return [];
    const price = row.buy_price ?? item.buy_price;
    if (typeof price !== "number" || !Number.isSafeInteger(item.max_stack) || item.max_stack < 1 ||
        typeof item.stackable !== "boolean") return [];
    const quote = purchaseTotal(price, row.minimum_quantity, availableCash);
    return quote.error ? [] : [{ row, total: quote.total }];
  }).sort((a, b) => a.total - b.total || a.row.id.localeCompare(b.row.id));
  for (const candidate of candidates) {
    const result = runtimeNpcCataloguePurchase(state, agent.identity.id, execution, candidate.row,
      JSON.stringify([agent.identity.id, "oja-oba-non-food", decision.startedAt]), {
        locationId, shopSlug, fixtureId: stall.id, fixtureKind: execution.assignment.task.fixtureKinds[0] ?? "",
        venueKind: "ojaObaMarket", sceneSlug: "oja-oba", minute: observedMinute,
        position, stationAvailable,
      });
    if (result.accepted) return result.state;
  }
  return state;
}

/** Purchase non-food goods from a catalogue-backed, authored retail interior.
 * The caller supplies the actual scene fixture kind; the command rechecks the
 * NPC's active shop assignment, scene, location-scoped offer and physical arrival.
 */
export function purchaseAtRetailVenue(
  state: PopulationRuntime,
  execution: PopulationVenueExecution,
  locationId: string,
  sceneSlug: string,
  rows: readonly PopulationFoodCatalogueRow[],
  fixtureKind: string,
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
      observedMinute !== now || current.scene.kind !== "venue" ||
      current.scene.locationSlug !== sceneSlug || !sameVenueExecution(current, execution))
    return state;
  const confirmed = confirmPopulationVenueArrival(current, agent, position, state.time, stationAvailable);
  if (!confirmed || confirmed.startedAt === null) return state;
  const availableCash = Math.max(0, agent.budget.cash - npcEssentialReserve());
  const candidates = rows.flatMap((row) => {
    const item = row.item;
    if (!row.is_available || !item || !row.shop ||
        row.shop.location_id !== locationId || !row.shop.is_open ||
        isDiningItem(item) ||
        !Number.isSafeInteger(row.minimum_quantity) || row.minimum_quantity < 1 ||
        (row.stock !== null && row.stock < row.minimum_quantity)) return [];
    const price = row.buy_price ?? item.buy_price;
    if (typeof price !== "number" || !Number.isSafeInteger(item.max_stack) || item.max_stack < 1 ||
        typeof item.stackable !== "boolean") return [];
    const quote = purchaseTotal(price, row.minimum_quantity, availableCash);
    return quote.error ? [] : [{ row, total: quote.total }];
  }).sort((a, b) => a.total - b.total || a.row.id.localeCompare(b.row.id));
  for (const candidate of candidates) {
    const result = runtimeNpcCataloguePurchase(state, agent.identity.id, execution, candidate.row,
      JSON.stringify([agent.identity.id, "retail", sceneSlug, decision.startedAt]), {
        locationId, shopSlug: candidate.row.shop!.slug, fixtureId: execution.assignment.fixtureId,
        fixtureKind, venueKind: "retail", sceneSlug, minute: observedMinute, position, stationAvailable,
      });
    if (result.accepted) return result.state;
  }
  return state;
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
