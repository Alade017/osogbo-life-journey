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
import { purchaseNpcHouse, type NpcHouseOffer } from "./npc-population-housing";
import type { ResidentialHomeAssignment } from "./npc-population-residences";
import {
  purchaseNpcPrimeRideVehicle,
  type NpcPrimeRideOffer,
} from "./npc-population-vehicles";

/**
 * Applies only pathfinder-verified residential compound associations.
 * This is not property ownership, tenancy, or proof of interior access.
 */
export function assignPopulationResidentialHomes(
  state: PopulationRuntime,
  assignments: readonly ResidentialHomeAssignment[],
): PopulationRuntime {
  if (!assignments.length) return state;
  const byNpc = new Map(state.agents.map((agent) => [agent.identity.id, agent]));
  const updates = new Map<string, ResidentialHomeAssignment>();
  for (const assignment of assignments) {
    const agent = byNpc.get(assignment.npcId);
    if (
      !agent ||
      agent.identity.source !== "generated" ||
      !assignment.npcId.trim() ||
      !assignment.compoundId.trim() ||
      !assignment.sceneSlug.trim() ||
      assignment.districtId !== agent.identity.homeDistrictId ||
      ![assignment.approach.x, assignment.approach.y].every(Number.isFinite)
    ) continue;
    const ownedMapping = agent.ownedHome?.residenceMapping;
    if (ownedMapping && (
      ownedMapping.compoundId !== assignment.compoundId ||
      assignment.compoundId !== `${ownedMapping.districtId}:${ownedMapping.sceneSlug}:${ownedMapping.obstacleId}` ||
      ownedMapping.sceneSlug !== assignment.sceneSlug ||
      ownedMapping.districtId !== assignment.districtId
    )) continue;
    if (agent.residentialHome) {
      const current = agent.residentialHome;
      if (
        current.compoundId === assignment.compoundId &&
        current.sceneSlug === assignment.sceneSlug &&
        current.districtId === assignment.districtId &&
        current.approach.x === assignment.approach.x &&
        current.approach.y === assignment.approach.y &&
        current.entrance.x === assignment.entrance.x &&
        current.entrance.y === assignment.entrance.y &&
        current.entranceIndex === assignment.entranceIndex
      ) continue;
      // Only a verified purchase mapping may replace an existing home. Do not
      // switch the actor while it is travelling, returning, or crossing a doorway.
      if (
        !ownedMapping ||
        agent.location?.journey ||
        (agent.neighborhoodReturn &&
          (agent.neighborhoodReturn.sceneSlug !== assignment.sceneSlug ||
            agent.neighborhoodReturn.status !== "walking")) ||
        agent.residentialVisit
      ) continue;
    }
    updates.set(agent.identity.id, assignment);
  }
  if (!updates.size) return state;
  return {
    ...state,
    agents: state.agents.map((agent) => {
      const residentialHome = updates.get(agent.identity.id);
      return residentialHome ? { ...agent, residentialHome } : agent;
    }),
  };
}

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
    execution.assignment.npcId !== npcId ||
    !evidence.completed ||
    execution.startedAt === null ||
    !Number.isSafeInteger(execution.startedAt) ||
    execution.startedAt < 0 ||
    evidence.completedMinute !== now ||
    !Number.isSafeInteger(evidence.requiredMinutes) ||
    evidence.requiredMinutes <= 0 ||
    now - execution.startedAt < evidence.requiredMinutes
  )
    return reject(state, "Work completion not confirmed.");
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
 * storefront and physical access. This does not reserve shared stock or call a
 * player purchase RPC; a catalogue snapshot alone never creates a sale.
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
  if (!agent || !purchaseId.trim() || !evidence.arrived || !evidence.stationAvailable ||
      evidence.facilityId !== access.facility.id || evidence.minute !== now ||
      !agent.location || agent.location.journey || !agent.destination ||
      !samePopulationScene(agent.location.endpoint.destination, scene) ||
      !samePopulationScene(agent.destination, scene) ||
      (agent.effectiveDecision?.activity !== "eat" && agent.effectiveDecision?.activity !== "shop") ||
      (purpose === "groceries" && agent.effectiveDecision?.activity !== "shop") ||
      agent.reaction === "safety" || agent.reaction === "closure") return reject(state, "Food purchase access not confirmed.");
  const id = JSON.stringify(["food-purchase", purchaseId]);
  if (agent.completedEconomyIds.includes(id)) return reject(state, "Food purchase already recorded.");
  const offer = populationFoodOffers(agent, access, rows, purpose, state.time.hour)[0];
  if (!offer) return reject(state, "No available affordable food offer.");
  const result = applyNpcEconomyEvent(agent.identity, agent.budget, {
    id, minute: now, kind: "expense", category: "food", amount: offer.total,
  });
  if (!result.accepted) return reject(state, result.reason ?? "Purchase rejected.");
  return {
    accepted: true, message: "NPC food purchase recorded.",
    state: replace(state, {
      ...agent, budget: result.budget,
      completedEconomyIds: [...agent.completedEconomyIds, id],
      foodInventory: addPopulationFoodStock(agent.foodInventory ?? [], offer),
    }),
  };
}


/**
 * NPC PrimeRide purchase command. It requires confirmed presence inside the
 * actual dealership scene and an active catalogue offer. The resulting
 * ownership remains local simulation state, separate from player ownership.
 */
export function runtimeNpcVehiclePurchase(
  state: PopulationRuntime,
  npcId: string,
  scene: PopulationDestination,
  offer: NpcPrimeRideOffer,
  purchaseId: string,
): PopulationCommandResult {
  const agent = state.agents.find((item) => item.identity.id === npcId);
  if (
    !agent ||
    !purchaseId.trim() ||
    scene.kind !== "venue" ||
    scene.locationSlug !== "car-dealership" ||
    !agent.location ||
    agent.location.journey ||
    !agent.destination ||
    !samePopulationScene(agent.location.endpoint.destination, scene) ||
    !samePopulationScene(agent.destination, scene) ||
    agent.effectiveDecision?.activity !== "shop" ||
    agent.reaction === "safety" ||
    agent.reaction === "closure"
  )
    return reject(state, "PrimeRide purchase access not confirmed.");

  const id = JSON.stringify(["vehicle-purchase", npcId, purchaseId]);
  if (agent.completedEconomyIds.includes(id))
    return reject(state, "Vehicle purchase already recorded.");

  const result = purchaseNpcPrimeRideVehicle(agent.identity, agent.budget, offer, {
    id,
    minute: minute(state),
  });
  if (!result.accepted) return reject(state, result.reason);

  return {
    accepted: true,
    message: "NPC PrimeRide vehicle purchase recorded.",
    state: replace(state, {
      ...agent,
      budget: result.budget,
      ownedVehicles: [...agent.ownedVehicles, result.vehicle],
      completedEconomyIds: [...agent.completedEconomyIds, id],
    }),
  };
}


/** NPC-only home purchase. The scene adapter must confirm the exact listing arrival. */
export function runtimeNpcHousePurchase(
  state: PopulationRuntime,
  npcId: string,
  offer: NpcHouseOffer,
  purchaseId: string,
  evidence: Readonly<{
    propertyId: string;
    districtId: string;
    compoundId: string;
    sceneSlug: string;
    minute: number;
    arrived: boolean;
  }>,
): PopulationCommandResult {
  const agent = state.agents.find((item) => item.identity.id === npcId);
  const now = minute(state);
  const destination = agent?.location?.endpoint.destination;
  if (
    !agent ||
    !purchaseId.trim() ||
    !evidence.arrived ||
    evidence.propertyId !== offer.propertyId ||
    evidence.districtId !== offer.districtId ||
    !offer.residenceMapping ||
    evidence.compoundId !== offer.residenceMapping.compoundId ||
    evidence.sceneSlug !== offer.residenceMapping.sceneSlug ||
    evidence.minute !== now ||
    !agent.location ||
    agent.location.journey ||
    destination?.kind !== "district" ||
    destination.districtId !== offer.districtId ||
    agent.destination?.kind !== "district" ||
    agent.destination.districtId !== offer.districtId ||
    agent.effectiveDecision?.activity !== "shop" ||
    agent.reaction === "safety" ||
    agent.reaction === "closure"
  ) return reject(state, "Home purchase access not confirmed.");

  const id = JSON.stringify(["home-purchase", npcId, purchaseId]);
  if (agent.completedEconomyIds.includes(id)) return reject(state, "Home purchase already recorded.");
  const result = purchaseNpcHouse(agent.identity, agent.budget, agent.ownedHome, offer, {
    id,
    minute: now,
  });
  if (!result.accepted || !result.home) return reject(state, result.reason ?? "Home purchase rejected.");
  return {
    accepted: true,
    message: "NPC home purchase recorded.",
    state: replace(state, {
      ...agent,
      budget: result.budget,
      ownedHome: result.home,
      completedEconomyIds: [...agent.completedEconomyIds, id],
    }),
  };
}
