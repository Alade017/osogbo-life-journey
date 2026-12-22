import { renewIncompleteRecovery } from "./npc-population-recovery-retry";
import { interruptPopulationExecution, sameExecutionIntent } from "./npc-population-interruption";
import type { SocialRecoveryProgress, NpcPeerRelationships } from "./npc-population-social-recovery";
import type { NpcResidentialVisit } from "./npc-population-residential-visit";
import type { MedicalVisitProgress } from "./npc-population-medical";
import type { SanitationProgress } from "./npc-population-sanitation";
import type { ResidentialRestProgress } from "./npc-population-rest-observer";
import type { DiningMealProgress } from "./npc-population-dining-observer";
import type { GroceryVisit } from "./npc-population-grocery-visit";
import type { PopulationFoodStock } from "./npc-population-food-catalogue";
import type { PopulationVenueExecution, VenueActivityCompletion } from "./npc-population-scene";
import { advanceGameTime, type GameTime } from "@/lib/game-time";
import { NPC_POPULATION, type PopulationIdentity } from "./npc-population";
import {
  advanceNpcNeeds,
  decideNpcActivity,
  initialNpcNeeds,
  type NpcNeeds,
  type NpcDecision,
  type NpcActivityIntent,
} from "./npc-population-needs";
import { initialNpcBudget, type NpcBudget, type NpcInventory, type NpcShopStockPurchase } from "./npc-population-economy";
import {
  initialPopulationRelationship,
  type PopulationRelationship,
} from "./npc-population-social";
import {
  resolvePopulationDestination,
  type PopulationDestination,
} from "./npc-population-movement";
import {
  populationEnvironmentReaction,
  type PopulationEnvironment,
} from "./npc-population-environment";

import {
  advancePopulationLocation,
  populationLocationOwner,
  type PopulationAccess,
  type PopulationLocation,
} from "./npc-population-location";
import type { JourneyEndpoint } from "./npc-population-travel";
import type { BukaArea } from "./buka-compound";

export type PopulationAgent = Readonly<{
  identity: PopulationIdentity;
  needs: NpcNeeds;
  location: PopulationLocation | null;
  effectiveDecision: NpcDecision | undefined;
  decision: NpcDecision | undefined;
  destination: PopulationDestination | null;
  reaction: ReturnType<typeof populationEnvironmentReaction>["reason"];
  budget: NpcBudget;
  completedEconomyIds: readonly string[];
  foodInventory?: readonly PopulationFoodStock[] | undefined;
  /** NPC-owned non-food goods; never aliases player inventory. */
  ownedItems?: NpcInventory["items"] | undefined;
  /** A completed meal is independent of purchase receipts. */
  completedMealIds?: readonly string[] | undefined;
  lastMealCompletionMinute?: number | undefined;
  completedCookingIds?: readonly string[] | undefined;
  diningMealProgress?: DiningMealProgress | undefined;
  residentialRestProgress?: ResidentialRestProgress | undefined;
  /** Consecutive, actor-verified minutes at an authorized residential stove. */
  residentialCookingProgress?: import("./npc-population-cooking-observer").ResidentialCookingProgress | undefined;
  /** Consecutive, actor-verified minutes eating a prepared meal at an authored home seat. */
  residentialMealProgress?: import("./npc-population-meal-observer").ResidentialMealProgress | undefined;
  /** Confirmed ownership of a mounted NPC residential interior; cleared only after exterior exit. */
  residentialVisit?: NpcResidentialVisit | undefined;
  sanitationProgress?: SanitationProgress | undefined;
  medicalVisitProgress?: MedicalVisitProgress | undefined;
  completedMedicalIds?: readonly string[] | undefined;
  lastMedicalCompletionMinute?: number | undefined;
  completedSanitationIds?: readonly string[] | undefined;
  lastSanitationCompletionMinute?: number | undefined;
  lastVerifiedRestEnergyMinute?: number | undefined;
  groceryVisit?: GroceryVisit | undefined;
  /** Persistent local Fuel & Go route checkpoint, separate from player movement. */
  fuelMartVisit?: Readonly<{
    leg: number;
    waypoint: number;
    position: readonly [number, number];
    decisionMinute: number;
    takingMeal?: boolean | undefined;
    mealProgress?: Readonly<{ itemId: string; startedMinute: number; lastMinute: number }> | undefined;
  }> | undefined;
  venueExecution?: PopulationVenueExecution | undefined;
  lastVenueCompletion?: VenueActivityCompletion | undefined;
  /** High-water mark prevents charging the same game minute twice across scene sessions. */
  lastVerifiedWorkEnergyMinute?: number | undefined;
  /** A local walk from a venue exit to the authored residential approach. */
  neighborhoodReturn?:
    | Readonly<{
        sceneSlug: string;
        status: "walking" | "arrived";
        position?: { x: number; y: number };
      }>
    | undefined;
  /** Last confirmed neighborhood position in authored scene coordinates, never road-grid coordinates. */
  neighborhoodPosition?: Readonly<{ sceneSlug: string; x: number; y: number }> | undefined;
  /** Arrival at a verified outdoor venue approach; this is not venue/interior ownership. */
  venueApproach?: Readonly<{
    sceneSlug: string;
    landmarkId: string;
    decisionMinute: number;
    status: "arrived";
    position: Readonly<{ x: number; y: number }>;
  }> | undefined;
  /** Last confirmed local scene position, in the venue's own coordinate system. */
  venuePosition?: readonly [number, number] | undefined;
  /** Frontend-only Buka zone ownership; never encoded as a road-grid location. */
  bukaVisit?: Readonly<{
    area: BukaArea;
    position: readonly [number, number];
    decisionMinute: number;
  }> | undefined;
  relationship: PopulationRelationship;
  peerRelationships?: NpcPeerRelationships | undefined;
  socialRecoveryProgress?: SocialRecoveryProgress | undefined;
  lastVerifiedSocialMinute?: number | undefined;
}>;
export type PopulationRuntime = Readonly<{
  characterId: string;
  time: GameTime;
  agents: readonly PopulationAgent[];
  /** NPC-local reservations against finite catalogue stock; persisted by the household repository. */
  npcShopStockPurchases?: readonly NpcShopStockPurchase[] | undefined;
}>;
export type PopulationRuntimeInputs = Readonly<{
  isActive: (slug: string) => boolean;
  access?: PopulationAccess;
  /** Planning-only mode freezes needs until real execution adapters are installed. */
  planningOnly?: boolean;
  initialEndpoint?: (identity: PopulationIdentity) => JourneyEndpoint | null;
  environmentAt: (time: GameTime) => PopulationEnvironment;
  /** Must represent a confirmed executed activity, not merely an intention. */
  performedActivity?: (agent: PopulationAgent, time: GameTime) => NpcActivityIntent | null;
}>;
const minute = (time: GameTime) => (time.day - 1) * 1440 + time.hour * 60 + time.minute;
const MAX_CATCHUP = 60;
const STEP = 5;

export function createPopulationRuntime(
  characterId: string,
  time: GameTime,
  population = NPC_POPULATION,
  persistedBudgets?: readonly NpcBudget[],
  persistedInventories?: readonly NpcInventory[],
  persistedStockPurchases?: readonly NpcShopStockPurchase[],
): PopulationRuntime {
  const budgetsByNpcId = new Map((persistedBudgets ?? []).map((budget) => [budget.npcId, budget]));
  const inventoriesByNpcId = new Map((persistedInventories ?? []).map((inventory) => [inventory.npcId, inventory.items]));
  return {
    characterId,
    time: { ...time },
    npcShopStockPurchases: persistedStockPurchases ?? [],
    agents: population.flatMap((identity) => {
      const budget = budgetsByNpcId.get(identity.id) ?? initialNpcBudget(identity);
      if (!budget) return [];
      const needs = initialNpcNeeds(identity);
      return [
        {
          identity,
          needs,
          budget,
          completedEconomyIds: [],
          foodInventory: [],
          ownedItems: inventoriesByNpcId.get(identity.id) ?? [],
          completedMealIds: [],
          completedCookingIds: [],
          location: null,
          effectiveDecision: undefined,
          relationship: initialPopulationRelationship(),
          decision: decideNpcActivity(identity, needs, time),
          destination: null,
          reaction: "routine" as const,
        },
      ];
    }),
  };
}

function updateAgent(
  agent: PopulationAgent,
  time: GameTime,
  elapsed: number,
  inputs: PopulationRuntimeInputs,
  environment: PopulationEnvironment,
): PopulationAgent {
  const location =
    agent.location ??
    (() => {
      const endpoint = inputs.initialEndpoint?.(agent.identity);
      return endpoint ? { endpoint, journey: null } : null;
    })();
  const owner = location ? populationLocationOwner(location, time) : null;
  const safe =
    owner &&
    !environment.unsafeDistrictIds.has(owner.districtId) &&
    (!owner.locationSlug ||
      (!environment.closedLocationSlugs.has(owner.locationSlug) &&
        inputs.isActive(owner.locationSlug)));
  const atIntendedDestination =
    owner &&
    agent.destination &&
    owner.kind === agent.destination.kind &&
    owner.districtId === agent.destination.districtId &&
    owner.locationSlug === agent.destination.locationSlug &&
    owner.landmarkId === agent.destination.landmarkId;
  const performed =
    location &&
    !location.journey &&
    safe &&
    atIntendedDestination &&
    agent.effectiveDecision &&
    inputs.performedActivity?.(agent, time) === agent.effectiveDecision.activity
      ? agent.effectiveDecision.activity
      : null;
  const needs = inputs.planningOnly
    ? agent.needs
    : advanceNpcNeeds(agent.needs, performed, elapsed);
  const planned = decideNpcActivity(agent.identity, needs, time, agent.decision);
  const decision = planned ? renewIncompleteRecovery(agent, planned, needs, minute(time)) : undefined;
  if (!decision)
    return { ...interruptPopulationExecution(agent), needs, decision, effectiveDecision: undefined, location, destination: null };
  // Exclude closed locations before selection so another active facility can be considered.
  const available = (slug: string) => inputs.isActive(slug) && !environment.closedLocationSlugs.has(slug);
  const requested = resolvePopulationDestination(agent.identity, decision, available);
  const reaction = populationEnvironmentReaction({
    npc: agent.identity,
    decision,
    destination: requested,
    currentDistrictId: owner?.districtId ?? null,
    time,
    environment,
  });
  const destination =
    reaction.reason === "safety" ||
    (reaction.reason === "closure" && reaction.decision === decision)
      ? null
      : (reaction.eventDestination ??
        resolvePopulationDestination(agent.identity, reaction.decision, available));
  const allowed =
    destination &&
    !environment.unsafeDistrictIds.has(destination.districtId) &&
    (!destination.locationSlug ||
      (inputs.isActive(destination.locationSlug) &&
        !environment.closedLocationSlugs.has(destination.locationSlug)));
  const target = allowed ? destination : null;
  const nextLocation =
    location && inputs.access
      ? advancePopulationLocation(
          agent.identity.id,
          location,
          target,
          time,
          environment,
          inputs.access,
        )
      : location;
  const effectiveDecision = target ? reaction.decision : undefined;
  const retain = sameExecutionIntent(agent,effectiveDecision,target,nextLocation,reaction.reason);
  return {
    ...(retain ? agent : interruptPopulationExecution(agent)),
    needs, decision, effectiveDecision, location: nextLocation, reaction: reaction.reason, destination: target,
  };
}

/** Bounded clock-driven planning only. No movement, activity completion or economic rewards are fabricated.
 * Large clock jumps skip old simulation work; backward corrections rebase without negative decay.
 */
export function advancePopulationRuntime(
  state: PopulationRuntime,
  time: GameTime,
  inputs: PopulationRuntimeInputs,
): PopulationRuntime {
  const elapsed = minute(time) - minute(state.time);
  if (elapsed === 0) return state;
  if (elapsed < 0) {
    return {
      ...state,
      time: { ...time },
      agents: state.agents.map((agent) => ({
        ...interruptPopulationExecution(agent),
        decision: decideNpcActivity(agent.identity, agent.needs, time),
        effectiveDecision: undefined,
        destination: null,
        reaction: "routine",
        location: agent.location?.journey ? null : agent.location,
      })),
    };
  }
  const bounded = Math.min(elapsed, MAX_CATCHUP);
  let clock = advanceGameTime(state.time, elapsed - bounded);
  let agents = state.agents;
  for (let remaining = bounded; remaining > 0;) {
    const step = Math.min(STEP, remaining);
    clock = advanceGameTime(clock, step);
    const environment = inputs.environmentAt(clock);
    agents = agents.map((agent) => updateAgent(agent, clock, step, inputs, environment));
    remaining -= step;
  }
  return { ...state, time: { ...time }, agents };
}
