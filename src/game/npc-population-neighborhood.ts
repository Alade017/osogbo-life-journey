import type { PopulationRuntime } from "./npc-population-runtime";

/** During the planning-only rollout, registered residents keep their existing outdoor
 * representation. Only confirmed local street intentions authorize wandering.
 * Other activities remain idle visual stand-ins until venue and home execution exist.
 * Anonymous crowd actors keep their original behavior.
 */
export function populationNeighborhoodPresence(runtime: PopulationRuntime | null, npcId: string, sceneSlug: string): boolean {
  if (!runtime) return true;
  const agent = runtime.agents.find(item => item.identity.id === npcId);
  if (!agent) return true;
  const districtId = sceneSlug === "city-centre" ? "olaiya" : sceneSlug;
  if (agent.identity.homeDistrictId !== districtId) return false;
  const decision = agent.effectiveDecision ?? agent.decision;
  return decision?.place === "street" && agent.reaction !== "safety" && agent.reaction !== "closure";
}
