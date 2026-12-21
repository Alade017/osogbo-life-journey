import { populationFoodOffers, addPopulationFoodStock, type PopulationFoodCatalogueRow, type PopulationFoodShopAccess } from "./npc-population-food-catalogue";
import type { PopulationFoodPurpose } from "./npc-population-food";
import type { PopulationAgent, PopulationRuntime } from "./npc-population-runtime";
import type { PopulationDestination } from "./npc-population-movement";
import { confirmPopulationVenueArrival, samePopulationScene, sameVenueExecution, type PopulationVenueExecution } from "./npc-population-scene";
import type { WalkPoint } from "./grid-walk-path";
import type { VenueFixture } from "@/lib/location-venue-designs";
import { purchaseTotal, shopIsOpen } from "@/lib/economy-service";
import { isDiningItem } from "@/lib/food-venue";
import { ojaObaSectors, ojaObaStalls } from "./oja-oba-market";
import {
  applyPopulationSocialAction,
  populationSocialActions,
  type PopulationSocialAction,
} from "./npc-population-social";
import {
  applyNpcEconomyEvent,
  chooseNpcPurchase,
  type NpcEconomyEvent,
  type NpcPurchaseOffer,
} from "./npc-population-economy";

export type PopulationCommandResult = Readonly<{
  state: PopulationRuntime;
  accepted: boolean;
  message: string;
}>;
export type PopulationConversationContext = Readonly<{
  scene: PopulationDestination;
  distance: number;
  maxDistance: number;
  available: boolean;
  moving: boolean;
}>;
const minute = (state: PopulationRuntime) =>
  (state.time.day - 1) * 1440 + state.time.hour * 60 + state.time.minute;
const reject = (state: PopulationRuntime, message: string): PopulationCommandResult => ({
  state,
  accepted: false,
  message,
});
const replace = (state: PopulationRuntime, agent: PopulationAgent): PopulationRuntime => ({
  ...state,
  agents: state.agents.map((current) =>
    current.identity.id === agent.identity.id ? agent : current,
  ),
});

function conversationContext(agent: PopulationAgent, context: PopulationConversationContext) {
  return {
    sameScene:
      !!agent.location &&
      !agent.location.journey &&
      samePopulationScene(agent.location.endpoint.destination, context.scene),
    nearby:
      Number.isFinite(context.distance) &&
      Number.isFinite(context.maxDistance) &&
      context.distance >= 0 &&
      context.maxDistance > 0 &&
      context.distance <= context.maxDistance,
    available: context.available,
    moving: context.moving,
  };
}
export function runtimeSocialActions(
  state: PopulationRuntime,
  npcId: string,
  context: PopulationConversationContext,
): readonly PopulationSocialAction[] {
  const agent = state.agents.find((a) => a.identity.id === npcId);
  return agent
    ? populationSocialActions(
        agent.identity,
        agent.relationship,
        state.time,
        conversationContext(agent, context),
      )
    : [];
}
export function runtimeSocialAction(
  state: PopulationRuntime,
  npcId: string,
  action: PopulationSocialAction,
  context: PopulationConversationContext,
): PopulationCommandResult {
  const agent = state.agents.find((a) => a.identity.id === npcId);
  if (!agent) return reject(state, "NPC unavailable.");
  const result = applyPopulationSocialAction({
    npc: agent.identity,
    relationship: agent.relationship,
    action,
    time: state.time,
    context: conversationContext(agent, context),
  });
  return {
    state:
      result.relationship === agent.relationship
        ? state
        : replace(state, { ...agent, relationship: result.relationship }),
    accepted: result.accepted,
    message: result.message,
  };
}

function transact(
  state: PopulationRuntime,
  agent: PopulationAgent,
  event: NpcEconomyEvent,
): PopulationCommandResult {
  const result = applyNpcEconomyEvent(agent.identity, agent.budget, event);
  return result.accepted
    ? {
        state: replace(state, { ...agent, budget: result.budget }),
        accepted: true,
        message: "NPC transaction recorded.",
      }
    : reject(state, result.reason ?? "Transaction rejected.");
}

/** Completion evidence must come from a scene adapter, not a schedule or animation.
 * Stable execution ID binds a reward to a single completion; local simulation is not a security boundary.
 */
export function runtimeCompleteNpcWork(
  state: PopulationRuntime,
  npcId: string,
  execution: PopulationVenueExecution,
  evidence: Readonly<{
    completed: boolean;
    completedMinute: number;
    requiredMinutes: number;
    pay: number;
    workplaceLocationId: string;
    workplacePlaceSlug: string;
  }>,
): PopulationCommandResult {
  const agent = state.agents.find((a) => a.identity.id === npcId);
  const now = minute(state);
  if (
    !agent ||
    !agent.location ||
    agent.location.journey ||
    !agent.destination ||
    !samePopulationScene(agent.location.endpoint.destination, execution.scene) ||
    !samePopulationScene(agent.destination, execution.scene) ||
    agent.effectiveDecision?.activity !== "work" ||
    execution.activity !== "work" ||
    !agent.identity.employment ||
    agent.identity.employment.locationSlug !== execution.scene.locationSlug ||
    agent.identity.employment.landmarkId !== execution.scene.landmarkId ||
    agent.identity.employment.districtId !== execution.scene.districtId ||
    agent.identity.employment.locationId !== evidence.workplaceLocationId ||
    agent.identity.employment.placeSlug !== evidence.workplacePlaceSlug ||
    !Number.isSafeInteger(evidence.pay) ||
    evidence.pay !== agent.identity.employment.salary ||
    execution.assignment.npcId !== npcId ||
    !evidence.completed ||
    execution.startedAt === null ||
    !Number.isSafeInteger(execution.startedAt) ||
    execution.startedAt < 0 ||
    execution.startedAt % 1440 < agent.identity.employment.shiftStartHour * 60 ||
    execution.startedAt % 1440 >= agent.identity.employment.shiftEndHour * 60 ||
    evidence.completedMinute !== now ||
    !Number.isSafeInteger(evidence.requiredMinutes) ||
    evidence.requiredMinutes <= 0 ||
    now - execution.startedAt < evidence.requiredMinutes ||
    !agent.lastVenueCompletion ||
    agent.lastVenueCompletion.activity !== "work" ||
    !samePopulationScene(agent.lastVenueCompletion.scene, execution.scene) ||
    agent.lastVenueCompletion.fixtureId !== execution.assignment.fixtureId ||
    agent.lastVenueCompletion.completedMinute !== now ||
    agent.lastVenueCompletion.verifiedMinutes < evidence.requiredMinutes ||
    agent.lastVenueCompletion.verifiedMinutes <
      agent.identity.employment.durationMinutes - 1 ||
    agent.lastVenueCompletion.id !== JSON.stringify([
      npcId,
      execution.scene.landmarkId,
      execution.assignment.fixtureId,
      "work",
      execution.startedAt,
    ])
  )
    return reject(state, "Work completion not confirmed by the venue observer.");
  const id = JSON.stringify([
    "work",
    npcId,
    execution.scene.locationSlug,
    execution.assignment.fixtureId,
    execution.startedAt,
  ]);
  if (agent.completedEconomyIds.includes(id)) return reject(state, "Work already credited.");
  const result = transact(state, agent, {
    id,
    minute: now,
    kind: "income",
    amount: evidence.pay,
    completedWork: true,
  });
  if (!result.accepted) return result;
  const updated = result.state.agents.find((a) => a.identity.id === npcId)!;
  return {
    ...result,
    state: replace(result.state, {
      ...updated,
      completedEconomyIds: [...updated.completedEconomyIds, id],
    }),
  };
}

/** Local purchase only. Caller confirms actual offer availability and venue access. */
export function runtimeNpcPurchase(
  state: PopulationRuntime,
  npcId: string,
  scene: PopulationDestination,
  offers: readonly NpcPurchaseOffer[],
  category: NpcPurchaseOffer["category"],
  purchaseId: string,
): PopulationCommandResult {
  const agent = state.agents.find((a) => a.identity.id === npcId);
  if (
    !agent ||
    !purchaseId.trim() ||
    !agent.location ||
    agent.location.journey ||
    !agent.destination ||
    !samePopulationScene(agent.location.endpoint.destination, scene) ||
    !samePopulationScene(agent.destination, scene) ||
    (category === "food"
      ? agent.effectiveDecision?.activity !== "eat" && agent.effectiveDecision?.activity !== "shop"
      : agent.effectiveDecision?.activity !== "shop")
  )
    return reject(state, "Purchase unavailable.");
  const id = JSON.stringify(["purchase", purchaseId]);
  if (agent.completedEconomyIds.includes(id)) return reject(state, "Purchase already recorded.");
  const offer = chooseNpcPurchase(agent.budget, offers, category);
  if (!offer) return reject(state, "No affordable offer.");
  const result = transact(state, agent, {
    id,
    minute: minute(state),
    kind: "expense",
    category,
    amount: offer.price,
  });
  if (!result.accepted) return result;
  const updated = result.state.agents.find((a) => a.identity.id === npcId)!;
  return {
    ...result,
    state: replace(result.state, {
      ...updated,
      completedEconomyIds: [...updated.completedEconomyIds, id],
    }),
  };
}

/** Purchase non-food catalogue goods after an exact market-stall arrival.
 * This changes only NPC cash, NPC-owned inventory and the NPC-local stock ledger.
 */
export function runtimeNpcCataloguePurchase(
  state: PopulationRuntime,
  npcId: string,
  execution: PopulationVenueExecution,
  row: PopulationFoodCatalogueRow,
  purchaseId: string,
  evidence: Readonly<{
    locationId: string;
    shopSlug: string;
    fixtureId: string;
    fixtureKind: string;
    venueKind: "ojaObaMarket" | "retail";
    sceneSlug: string;
    minute: number;
    position: WalkPoint;
    stationAvailable: boolean;
  }>,
): PopulationCommandResult {
  const agent = state.agents.find((item) => item.identity.id === npcId);
  const now = minute(state);
  const scene = execution.scene;
  const item = row.item;
  const stall = ojaObaStalls.find((candidate) => candidate.id === execution.assignment.fixtureId);
  const decision = agent?.effectiveDecision;
  const ojaObaAccess = evidence.venueKind === "ojaObaMarket" &&
    scene.locationSlug === "oja-oba" &&
    !!stall && (stall.sector === "household" || stall.sector === "textiles") &&
    row.shop?.slug === ojaObaSectors[stall.sector].shopSlug;
  const retailAccess = evidence.venueKind === "retail" &&
    !!evidence.sceneSlug && scene.locationSlug === evidence.sceneSlug &&
    ["counter", "shelf", "display", "table"].includes(evidence.fixtureKind) &&
    execution.assignment.task.fixtureKinds.includes(evidence.fixtureKind as VenueFixture["kind"]);
  if (!agent || agent.identity.source !== "generated" || !purchaseId.trim() ||
      !row.id.trim() || !item || !item.id.trim() || !item.name.trim() || !row.is_available || !row.shop ||
      !evidence.stationAvailable || evidence.minute !== now ||
      evidence.fixtureId !== execution.assignment.fixtureId ||
      execution.activity !== "shop" || execution.assignment.npcId !== npcId ||
      execution.startedAt === null || !agent.venueExecution ||
      agent.venueExecution.startedAt === null || agent.venueExecution.startedAt !== execution.startedAt ||
      !sameVenueExecution(agent.venueExecution, execution) ||
      !agent.location || agent.location.journey ||
      !samePopulationScene(agent.location.endpoint.destination, scene) ||
      !agent.destination || !samePopulationScene(agent.destination, scene) ||
      decision?.activity !== "shop" || decision.startedAt !== execution.decisionMinute ||
      row.shop.location_id !== evidence.locationId || row.shop.slug !== evidence.shopSlug ||
      scene.kind !== "venue" || (!ojaObaAccess && !retailAccess) ||
      isDiningItem(item) ||
      !shopIsOpen(row.shop.is_open, row.shop.opening_hour, row.shop.closing_hour, state.time.hour) ||
      !Number.isSafeInteger(confirmPopulationVenueArrival(execution, agent, evidence.position, state.time, evidence.stationAvailable)?.startedAt))
    return reject(state, "NPC shop purchase access not confirmed.");

  const id = JSON.stringify(["catalogue-purchase", purchaseId]);
  if (agent.completedEconomyIds.includes(id)) return reject(state, "NPC purchase already recorded.");
  const stockPurchases = state.npcShopStockPurchases ?? [];
  const reserved = stockPurchases
    .filter((purchase) => purchase.offerId === row.id)
    .reduce((total, purchase) => total + purchase.quantity, 0);
  const availableStock = row.stock === null ? null : Math.max(0, row.stock - reserved);
  const quantity = row.minimum_quantity;
  const owned = agent.ownedItems ?? [];
  const current = owned.find((entry) => entry.itemId === item.id);
  const capacity = Math.min(item.max_stack, item.stackable ? item.max_stack : 1) -
    (current?.quantity ?? 0);
  const price = row.buy_price ?? item.buy_price;
  const quote = typeof price === "number"
    ? purchaseTotal(price, quantity, agent.budget.cash)
    : { total: 0, error: "This item is not for sale." };
  if (!Number.isSafeInteger(item.max_stack) || item.max_stack < 1 || typeof item.stackable !== "boolean" ||
      !Number.isSafeInteger(quantity) || quantity < 1 || quantity > capacity ||
      (availableStock !== null && (!Number.isSafeInteger(availableStock) || availableStock < quantity)) ||
      quote.error || !Number.isSafeInteger(quote.total) || quote.total <= 0)
    return reject(state, "No affordable stock or inventory capacity for this item.");

  const result = transact(state, agent, {
    id, minute: now, kind: "expense", category: "household", amount: quote.total,
  });
  if (!result.accepted) return result;
  const updated = result.state.agents.find((entry) => entry.identity.id === npcId)!;
  const nextItem = {
    itemId: item.id, name: item.name,
    quantity: (current?.quantity ?? 0) + quantity,
    maxStack: item.max_stack, stackable: item.stackable,
  };
  const nextOwned = current
    ? owned.map((entry) => entry.itemId === item.id ? nextItem : entry)
    : [...owned, nextItem];
  return {
    ...result,
    state: {
      ...replace(result.state, {
        ...updated,
        ownedItems: nextOwned,
        completedEconomyIds: [...updated.completedEconomyIds, id],
      }),
      npcShopStockPurchases: row.stock === null ? stockPurchases : [
        ...stockPurchases.filter((purchase) => purchase.offerId !== row.id),
        { offerId: row.id, quantity: reserved + quantity },
      ],
    },
  };
}

/** Fuel & Go's custom route has no PopulationVenueExecution. This command binds
 * the purchase to its own checkpointed visit and authored checkout instead.
 */
export function runtimeNpcFuelMartCataloguePurchase(
  state: PopulationRuntime,
  npcId: string,
  row: PopulationFoodCatalogueRow,
  purchaseId: string,
  access: PopulationFoodShopAccess,
  evidence: Readonly<{ minute: number; position: WalkPoint; stationAvailable: boolean }>,
): PopulationCommandResult {
  const agent = state.agents.find((item) => item.identity.id === npcId);
  const visit = agent?.fuelMartVisit;
  const scene = agent?.location?.endpoint.destination;
  const checkout = martFixtures.find((fixture) => fixture.id === "checkout");
  const now = minute(state);
  const item = row.item;
  const atCheckout = !!checkout && evidence.position.every(Number.isFinite) &&
    Math.hypot(evidence.position[0] - checkout.approach[0], evidence.position[1] - checkout.approach[1]) <= 0.15;
  if (!agent || agent.identity.source !== "generated" || !visit || visit.leg !== 3 ||
      visit.takingMeal || visit.decisionMinute !== agent.effectiveDecision?.startedAt ||
      agent.effectiveDecision?.activity !== "shop" || !scene || scene.kind !== "venue" ||
      scene.locationSlug !== "fuel-and-go" || !agent.location || agent.location.journey ||
      !agent.destination || !samePopulationScene(agent.destination, scene) ||
      !samePopulationScene(access.facility.destination, scene) ||
      access.facility.destination.locationSlug !== "fuel-and-go" ||
      !access.facility.purposes.includes("groceries") ||
      evidence.minute !== now || !evidence.stationAvailable || !atCheckout ||
      !purchaseId.trim() || !row.id.trim() || !row.is_available || !item ||
      !row.shop || row.shop.location_id !== access.locationId ||
      !access.shopIds.includes(row.shop.id) || row.shop.slug !== FUEL_AND_GO.shopSlug ||
      !shopIsOpen(row.shop.is_open, row.shop.opening_hour, row.shop.closing_hour, state.time.hour) ||
      isDiningItem(item))
    return reject(state, "Fuel & Go purchase access not confirmed.");

  const id = JSON.stringify(["fuel-mart-catalogue-purchase", purchaseId]);
  if (agent.completedEconomyIds.includes(id))
    return reject(state, "NPC purchase already recorded.");
  const stockPurchases = state.npcShopStockPurchases ?? [];
  const reserved = stockPurchases.filter((purchase) => purchase.offerId === row.id)
    .reduce((total, purchase) => total + purchase.quantity, 0);
  const quantity = row.minimum_quantity;
  const availableStock = row.stock === null ? null : Math.max(0, row.stock - reserved);
  const owned = agent.ownedItems ?? [];
  const current = owned.find((entry) => entry.itemId === item.id);
  const capacity = Math.min(item.max_stack, item.stackable ? item.max_stack : 1) -
    (current?.quantity ?? 0);
  const price = row.buy_price ?? item.buy_price;
  const availableCash = Math.max(0, agent.budget.cash - npcEssentialReserve());
  const quote = typeof price === "number"
    ? purchaseTotal(price, quantity, availableCash)
    : { total: 0, error: "This item is not for sale." };
  if (!Number.isSafeInteger(item.max_stack) || item.max_stack < 1 ||
      typeof item.stackable !== "boolean" || !Number.isSafeInteger(quantity) ||
      quantity < 1 || quantity > capacity ||
      (availableStock !== null && (!Number.isSafeInteger(availableStock) || availableStock < quantity)) ||
      quote.error || !Number.isSafeInteger(quote.total) || quote.total <= 0)
    return reject(state, "No affordable stock or inventory capacity for this item.");

  const result = applyNpcEconomyEvent(agent.identity, agent.budget, {
    id, minute: now, kind: "expense", category: "household", amount: quote.total,
  });
  if (!result.accepted) return reject(state, result.reason ?? "Purchase rejected.");
  const nextItem = {
    itemId: item.id, name: item.name, quantity: (current?.quantity ?? 0) + quantity,
    maxStack: item.max_stack, stackable: item.stackable,
  };
  const nextOwned = current
    ? owned.map((entry) => entry.itemId === item.id ? nextItem : entry)
    : [...owned, nextItem];
  return {
    accepted: true,
    message: "Fuel & Go NPC purchase recorded.",
    state: {
      ...replace(state, {
        ...agent, budget: result.budget, ownedItems: nextOwned,
        completedEconomyIds: [...agent.completedEconomyIds, id],
      }),
      npcShopStockPurchases: row.stock === null ? stockPurchases : [
        ...stockPurchases.filter((purchase) => purchase.offerId !== row.id),
        { offerId: row.id, quantity: reserved + quantity },
      ],
    },
  };
}

/** Osun Mall's supermarket uses the grocery-visit route rather than the
 * standard venue-execution actor. Accept purchases only at its authored stop.
 */
export function runtimeNpcMallCataloguePurchase(
  state: PopulationRuntime,
  npcId: string,
  row: PopulationFoodCatalogueRow,
  purchaseId: string,
  access: PopulationFoodShopAccess,
  evidence: Readonly<{ minute: number; position: WalkPoint; stationAvailable: boolean }>,
): PopulationCommandResult {
  const agent = state.agents.find((item) => item.identity.id === npcId);
  const visit = agent?.groceryVisit;
  const scene = agent?.location?.endpoint.destination;
  const stop = mallStopById.supermarket.point;
  const now = minute(state);
  const item = row.item;
  const atSupermarket = evidence.position.every(Number.isFinite) &&
    Math.hypot(evidence.position[0] - stop[0], evidence.position[1] - stop[1]) <= 0.15;
  const queueOwner = state.agents
    .filter((candidate) => candidate.groceryVisit?.kind === "mall")
    .sort((a, b) => a.groceryVisit!.queueOrder - b.groceryVisit!.queueOrder ||
      a.groceryVisit!.decisionMinute - b.groceryVisit!.decisionMinute ||
      a.identity.id.localeCompare(b.identity.id))[0]?.identity.id;
  if (!agent || agent.identity.source !== "generated" || !visit || visit.kind !== "mall" ||
      visit.leg !== 0 || visit.decisionMinute !== agent.effectiveDecision?.startedAt ||
      agent.effectiveDecision?.activity !== "shop" || queueOwner !== npcId ||
      !scene || scene.kind !== "venue" || scene.locationSlug !== "osun-mall" ||
      !agent.location || agent.location.journey || !agent.destination ||
      !samePopulationScene(agent.destination, scene) ||
      !samePopulationScene(access.facility.destination, scene) ||
      access.facility.destination.locationSlug !== "osun-mall" ||
      !access.facility.purposes.includes("groceries") || evidence.minute !== now ||
      !evidence.stationAvailable || !atSupermarket || !purchaseId.trim() ||
      !row.id.trim() || !row.is_available || !item || !row.shop ||
      row.shop.location_id !== access.locationId || !access.shopIds.includes(row.shop.id) ||
      row.shop.slug !== OSUN_MALL_GROCERY_SHOP ||
      !shopIsOpen(row.shop.is_open, row.shop.opening_hour, row.shop.closing_hour, state.time.hour) ||
      isDiningItem(item))
    return reject(state, "Osun Mall supermarket purchase access not confirmed.");

  const id = JSON.stringify(["mall-catalogue-purchase", purchaseId]);
  if (agent.completedEconomyIds.includes(id))
    return reject(state, "NPC purchase already recorded.");
  const stockPurchases = state.npcShopStockPurchases ?? [];
  const reserved = stockPurchases.filter((purchase) => purchase.offerId === row.id)
    .reduce((total, purchase) => total + purchase.quantity, 0);
  const quantity = row.minimum_quantity;
  const availableStock = row.stock === null ? null : Math.max(0, row.stock - reserved);
  const owned = agent.ownedItems ?? [];
  const current = owned.find((entry) => entry.itemId === item.id);
  const capacity = Math.min(item.max_stack, item.stackable ? item.max_stack : 1) -
    (current?.quantity ?? 0);
  const price = row.buy_price ?? item.buy_price;
  const availableCash = Math.max(0, agent.budget.cash - npcEssentialReserve());
  const quote = typeof price === "number"
    ? purchaseTotal(price, quantity, availableCash)
    : { total: 0, error: "This item is not for sale." };
  if (!Number.isSafeInteger(item.max_stack) || item.max_stack < 1 ||
      typeof item.stackable !== "boolean" || !Number.isSafeInteger(quantity) ||
      quantity < 1 || quantity > capacity ||
      (availableStock !== null && (!Number.isSafeInteger(availableStock) || availableStock < quantity)) ||
      quote.error || !Number.isSafeInteger(quote.total) || quote.total <= 0)
    return reject(state, "No affordable stock or inventory capacity for this item.");

  const result = applyNpcEconomyEvent(agent.identity, agent.budget, {
    id, minute: now, kind: "expense", category: "household", amount: quote.total,
  });
  if (!result.accepted) return reject(state, result.reason ?? "Purchase rejected.");
  const nextItem = {
    itemId: item.id, name: item.name, quantity: (current?.quantity ?? 0) + quantity,
    maxStack: item.max_stack, stackable: item.stackable,
  };
  const nextOwned = current
    ? owned.map((entry) => entry.itemId === item.id ? nextItem : entry)
    : [...owned, nextItem];
  return {
    accepted: true,
    message: "Osun Mall NPC purchase recorded.",
    state: {
      ...replace(state, {
        ...agent, budget: result.budget, ownedItems: nextOwned,
        completedEconomyIds: [...agent.completedEconomyIds, id],
      }),
      npcShopStockPurchases: row.stock === null ? stockPurchases : [
        ...stockPurchases.filter((purchase) => purchase.offerId !== row.id),
        { offerId: row.id, quantity: reserved + quantity },
      ],
    },
  };
}

/** Local NPC-only purchase. A mounted scene adapter must confirm the exact
 * storefront and physical access. Finite stock is reserved only inside the active
 * NPC runtime snapshot; this does not mutate authoritative shop stock or call a
 * player purchase RPC.
 */
export function runtimeNpcFoodPurchase(
  state: PopulationRuntime,
  npcId: string,
  access: PopulationFoodShopAccess,
  rows: readonly PopulationFoodCatalogueRow[],
  purpose: PopulationFoodPurpose,
  purchaseId: string,
  evidence: Readonly<{ facilityId: string; minute: number; arrived: boolean; stationAvailable: boolean }>,
): PopulationCommandResult {
  const agent = state.agents.find((item) => item.identity.id === npcId);
  const scene = access.facility.destination;
  const now = minute(state);
  const decision = agent?.effectiveDecision;
  const ownsBukaZone =
    access.facility.zoneId === "zone-buka-stall" &&
    agent?.bukaVisit?.area === "hall" &&
    agent.bukaVisit.decisionMinute === decision?.startedAt &&
    scene.kind === "district" &&
    scene.districtId === "olaiya" &&
    !scene.locationSlug &&
    !scene.landmarkId;
  const ownsFuelMartCheckout =
    scene.kind !== "venue" || scene.locationSlug !== "fuel-and-go" ||
    (!!agent?.fuelMartVisit &&
      agent.fuelMartVisit.leg === 3 &&
      !agent.fuelMartVisit.takingMeal &&
      agent.fuelMartVisit.decisionMinute === decision?.startedAt);
  const ownsScene =
    !!agent &&
    (ownsBukaZone ||
      (!!agent.location &&
        !agent.location.journey &&
        samePopulationScene(agent.location.endpoint.destination, scene)));
  if (!agent || agent.identity.source !== "generated" ||
      !purchaseId.trim() || !evidence.arrived || !evidence.stationAvailable ||
      evidence.facilityId !== access.facility.id || evidence.minute !== now ||
      !ownsScene || !ownsFuelMartCheckout ||
      !agent.destination || !samePopulationScene(agent.destination, scene) ||
      (decision?.activity !== "eat" && decision?.activity !== "shop") ||
      (purpose === "groceries" && decision?.activity !== "shop") ||
      agent.reaction === "safety" || agent.reaction === "closure")
    return reject(state, "Food purchase access not confirmed.");
  const id = JSON.stringify(["food-purchase", purchaseId]);
  if (agent.completedEconomyIds.includes(id)) return reject(state, "Food purchase already recorded.");
  const stockPurchases = state.npcShopStockPurchases ?? [];
  const availableRows = rows.map((row) => {
    if (row.stock === null) return row;
    const consumed = stockPurchases
      .filter((purchase) => purchase.offerId === row.id)
      .reduce((total, purchase) => total + purchase.quantity, 0);
    return { ...row, stock: Math.max(0, row.stock - consumed) };
  });
  const offer = populationFoodOffers(agent, access, availableRows, purpose, state.time.hour)[0];
  if (!offer) return reject(state, "No available affordable food offer.");
  const originalOfferRow = rows.find((row) => row.id === offer.id);
  const result = applyNpcEconomyEvent(agent.identity, agent.budget, {
    id, minute: now, kind: "expense", category: "food", amount: offer.total,
  });
  if (!result.accepted) return reject(state, result.reason ?? "Purchase rejected.");
  return {
    accepted: true, message: "NPC food purchase recorded.",
    state: {
      ...replace(state, {
        ...agent, budget: result.budget,
        completedEconomyIds: [...agent.completedEconomyIds, id],
        foodInventory: addPopulationFoodStock(agent.foodInventory ?? [], offer),
      }),
      npcShopStockPurchases: originalOfferRow?.stock === null ? stockPurchases : [
        ...stockPurchases.filter((purchase) => purchase.offerId !== offer.id),
        { offerId: offer.id, quantity: (stockPurchases.find((purchase) => purchase.offerId === offer.id)?.quantity ?? 0) + offer.quantity },
      ],
    },
  };
}
