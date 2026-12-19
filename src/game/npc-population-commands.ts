import { populationFoodOffers, addPopulationFoodStock, type PopulationFoodCatalogueRow, type PopulationFoodShopAccess } from "./npc-population-food-catalogue";
import type { PopulationFoodPurpose } from "./npc-population-food";
import type { PopulationAgent, PopulationRuntime } from "./npc-population-runtime";
import type { PopulationDestination } from "./npc-population-movement";
import { samePopulationScene, type PopulationVenueExecution } from "./npc-population-scene";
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
