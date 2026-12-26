import type { PopulationAgent } from "./npc-population-runtime";
import { populationNeedRecoveryTarget, type NpcDecision, type NpcNeeds } from "./npc-population-needs";

/** A completed atomic treatment may be smaller than the need's exit target.
 * Start a new attempt only after a verified completion, on a later clock tick.
 * Keep the original need priority and never fabricate recovery or retry a failed
 * purchase by erasing its receipt. Scheduled meals remain one per decision.
 */
export function renewIncompleteRecovery(agent: PopulationAgent, decision: NpcDecision,
  needs: NpcNeeds, now: number): NpcDecision {
  const old = agent.effectiveDecision;
  if (!old || old.startedAt !== decision.startedAt || old.activity !== decision.activity ||
      old.reason !== decision.reason || decision.reason === "schedule" ||
      now <= decision.startedAt) return decision;
  const target = populationNeedRecoveryTarget(decision.reason);
  if (target === undefined || needs[decision.reason] >= target) return decision;
  const id = agent.identity.id, started = decision.startedAt;
  let completed = false;
  if (decision.reason === "hunger" && decision.activity === "eat")
    completed = !!agent.completedMealIds?.includes(JSON.stringify([id,"meal",started])) &&
      now > (agent.lastMealCompletionMinute ?? started);
  else if (decision.reason === "health" && decision.activity === "medical-care")
    completed = !!agent.completedMedicalIds?.includes(JSON.stringify([id,"medical",started])) &&
      now > (agent.lastMedicalCompletionMinute ?? started);
  else if (decision.reason === "bladder" && decision.activity === "toilet")
    completed = !!agent.completedSanitationIds?.includes(JSON.stringify([id,"sanitation","toilet",started])) &&
      now > (agent.lastSanitationCompletionMinute ?? started);
  else if (decision.reason === "hygiene" && decision.activity === "wash")
    completed = ["shower","wash_hands"].some(action => agent.completedSanitationIds?.includes(JSON.stringify([id,"sanitation",action,started]))) &&
      now > (agent.lastSanitationCompletionMinute ?? started);
  return completed ? {...decision,startedAt:now} : decision;
}
