import type { PopulationRuntime } from "./npc-population-runtime";
import type { PopulationDestination } from "./npc-population-movement";
import { samePopulationScene } from "./npc-population-scene";
import type { PopulationCommandResult } from "./npc-population-commands";

export type PopulationMealCompletion = Readonly<{
  scene: PopulationDestination;
  zoneId?: "zone-buka-stall" | undefined;
  fixtureId?: string | undefined;
  position?: readonly [number, number] | undefined;
  itemId: string;
  decisionMinute: number;
  startedMinute: number;
  completedMinute: number;
  /** Consecutive observed minutes from a mounted consumption adapter. */
  verifiedMinutes: number;
  completed: boolean;
  stationAvailable: boolean;
}>;

/** Atomic consumption only. Evidence must originate from a real mounted actor;
 * this local reducer is not a server security boundary. No animation or clock
 * advancement is triggered here. The caller must track uninterrupted execution.
 */
export function runtimeConsumeNpcMeal(
  state: PopulationRuntime,
  npcId: string,
  evidence: PopulationMealCompletion,
): PopulationCommandResult {
  const reject = (message: string): PopulationCommandResult => ({ state, accepted: false, message });
  const agent = state.agents.find((item) => item.identity.id === npcId);
  const now = (state.time.day - 1) * 1440 + state.time.hour * 60 + state.time.minute;
  const decision = agent?.effectiveDecision;
  const evidencePosition = evidence.position;
  const venueExecution = agent?.venueExecution;
  const confirmedBukaZone =
    evidence.zoneId === "zone-buka-stall" &&
    agent?.bukaVisit?.area === "hall" &&
    !!venueExecution &&
    venueExecution.activity === "eat" &&
    venueExecution.decisionMinute === evidence.decisionMinute &&
    samePopulationScene(venueExecution.scene, evidence.scene) &&
    evidence.fixtureId === venueExecution.assignment.fixtureId &&
    !!evidencePosition &&
    evidencePosition.every(Number.isFinite) &&
    Math.hypot(
      evidencePosition[0] - venueExecution.assignment.target[0],
      evidencePosition[1] - venueExecution.assignment.target[1],
    ) <= 0.15 &&
    evidence.scene.kind === "district" &&
    evidence.scene.districtId === "olaiya" &&
    !evidence.scene.locationSlug &&
    !evidence.scene.landmarkId;
  const ownsScene =
    !!agent &&
    (confirmedBukaZone ||
      (!!agent.location &&
        !agent.location.journey &&
        samePopulationScene(agent.location.endpoint.destination, evidence.scene)));
  if (!agent || agent.identity.source !== "generated" || !ownsScene ||
      !agent.destination || !samePopulationScene(agent.destination, evidence.scene) ||
      decision?.activity !== "eat" ||
      decision.startedAt !== evidence.decisionMinute || !evidence.completed || !evidence.stationAvailable ||
      !Number.isSafeInteger(evidence.startedMinute) || evidence.startedMinute < decision.startedAt ||
      evidence.startedMinute < 0 || evidence.completedMinute !== now ||
      !Number.isSafeInteger(evidence.verifiedMinutes) || evidence.verifiedMinutes <= 0 ||
      evidence.verifiedMinutes !== now - evidence.startedMinute ||
      agent.reaction === "safety" || agent.reaction === "closure")
    return reject("Meal completion not confirmed.");
  // One completed meal per decision, including remount/replay with altered start time.
  const id = JSON.stringify([npcId, "meal", decision.startedAt]);
  if (now <= (agent.lastMealCompletionMinute ?? -1) ||
      evidence.startedMinute < (agent.lastMealCompletionMinute ?? -1) || agent.completedMealIds?.includes(id)) return reject("Meal already consumed.");
  const inventory = agent.foodInventory ?? [];
  const item = inventory.find((entry) => entry.itemId === evidence.itemId);
  const effect = item?.mealEffect;
  if (!item || item.preparation !== "consumable" || !Number.isSafeInteger(item.quantity) ||
      item.quantity <= 0 || !effect || !Number.isInteger(effect.hungerRestore) ||
      effect.hungerRestore <= 0 || effect.hungerRestore > 100 ||
      !Number.isInteger(effect.durationMinutes) || effect.durationMinutes < 1 ||
      effect.durationMinutes > 60 || evidence.verifiedMinutes < effect.durationMinutes ||
      !Number.isFinite(agent.needs.hunger) || agent.needs.hunger < 0 || agent.needs.hunger >= 100)
    return reject("No eligible meal to consume.");
  const remaining = inventory.flatMap((entry) =>
    entry !== item ? [entry] : entry.quantity > 1 ? [{ ...entry, quantity: entry.quantity - 1 }] : []);
  return {
    accepted: true,
    message: "NPC meal consumed.",
    state: {
      ...state,
      agents: state.agents.map((entry) => entry !== agent ? entry : {
        ...agent,
        foodInventory: remaining,
        completedMealIds: [...(agent.completedMealIds ?? []), id],
        lastMealCompletionMinute: now,
        needs: Object.freeze({ ...agent.needs, hunger: Math.min(100, agent.needs.hunger + effect.hungerRestore) }),
      }),
    },
  };
}
