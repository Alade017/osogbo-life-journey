import type { SocialRecoveryProgress, NpcPeerRelationships } from "./npc-population-social-recovery";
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
import { initialNpcBudget, type NpcBudget } from "./npc-population-economy";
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
  /** A completed meal is independent of purchase receipts. */
  completedMealIds?: readonly string[] | undefined;
  completedCookingIds?: readonly string[] | undefined;
  diningMealProgress?: DiningMealProgress | undefined;
  residentialRestProgress?: ResidentialRestProgress | undefined;
  sanitationProgress?: SanitationProgress | undefined;
  medicalVisitProgress?: MedicalVisitProgress | undefined;
  completedMedicalIds?: readonly string[] | undefined;
  lastMedicalCompletionMinute?: number | undefined;
  completedSanitationIds?: readonly string[] | undefined;
  lastSanitationCompletionMinute?: number | undefined;
  lastVerifiedRestEnergyMinute?: number | undefined;
  groceryVisit?: GroceryVisit | undefined;
  /** Persistent local Fuel & Go route checkpoint, separate from player movement. */
  fuelMartVisit?: Readonly<{ leg: number; waypoint: number; position: readonly [number, number]; decisionMinute: number }> | undefined;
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
  /** Last confirmed local scene position, in the venue's own coordinate system. */
  venuePosition?: readonly [number, number] | undefined;
  relationship: PopulationRelationship;
  peerRelationships?: NpcPeerRelationships | undefined;
  socialRecoveryProgress?: SocialRecoveryProgress | undefined;
  lastVerifiedSocialMinute?: number | undefined;
}>;
export type PopulationRuntime = Readonly<{
  characterId: string;
  time: GameTime;
  agents: readonly PopulationAgent[];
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
): PopulationRuntime {
  return {
    characterId,
    time: { ...time },
    agents: population.flatMap((identity) => {
      const budget = initialNpcBudget(identity);
      if (!budget) return [];
      const needs = initialNpcNeeds(identity);
      return [
        {
          identity,
          needs,
          budget,
          completedEconomyIds: [],
          foodInventory: [],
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
  const decision = decideNpcActivity(agent.identity, needs, time, agent.decision);
  if (!decision)
    return { ...agent, needs, decision, effectiveDecision: undefined, location, destination: null, residentialRestProgress: undefined, sanitationProgress: undefined, medicalVisitProgress: undefined, socialRecoveryProgress: undefined };
  const requested = resolvePopulationDestination(agent.identity, decision, inputs.isActive);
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
        resolvePopulationDestination(agent.identity, reaction.decision, inputs.isActive));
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
  const sameTask =
    target &&
    agent.destination &&
    target.kind === agent.destination.kind &&
    target.districtId === agent.destination.districtId &&
    target.locationSlug === agent.destination.locationSlug &&
    target.landmarkId === agent.destination.landmarkId &&
    agent.effectiveDecision?.activity === reaction.decision.activity;
  return {
    ...agent,
    needs,
    decision,
    effectiveDecision: target ? reaction.decision : undefined,
    location: nextLocation,
    reaction: reaction.reason,
    destination: target,
    venueExecution: sameTask ? agent.venueExecution : undefined,
    diningMealProgress: sameTask && agent.effectiveDecision?.startedAt === reaction.decision.startedAt ? agent.diningMealProgress : undefined,
    socialRecoveryProgress: sameTask && agent.effectiveDecision?.startedAt === reaction.decision.startedAt &&
      !nextLocation?.journey ? agent.socialRecoveryProgress : undefined,
    medicalVisitProgress: sameTask && agent.effectiveDecision?.startedAt === reaction.decision.startedAt &&
      !nextLocation?.journey ? agent.medicalVisitProgress : undefined,
    sanitationProgress: sameTask && agent.effectiveDecision?.startedAt === reaction.decision.startedAt &&
      !nextLocation?.journey ? agent.sanitationProgress : undefined,
    residentialRestProgress: sameTask && agent.effectiveDecision?.startedAt === reaction.decision.startedAt &&
      !nextLocation?.journey ? agent.residentialRestProgress : undefined,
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
        ...agent,
        decision: decideNpcActivity(agent.identity, agent.needs, time),
        effectiveDecision: undefined,
        destination: null,
        reaction: "routine",
        venueExecution: undefined,
        diningMealProgress: undefined,
        residentialRestProgress: undefined,
        sanitationProgress: undefined,
        medicalVisitProgress: undefined,
        socialRecoveryProgress: undefined,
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
