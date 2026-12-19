import type { PopulationAgent } from "./npc-population-runtime";
import type { NpcDecision } from "./npc-population-needs";
import type { PopulationDestination } from "./npc-population-movement";
import type { PopulationLocation } from "./npc-population-location";

/** Cancel transient execution only. Preserve confirmed ownership, route
 * checkpoints needed to leave a venue, completed receipts and earned recovery. */
export function interruptPopulationExecution(agent:PopulationAgent):PopulationAgent{
  return {...agent,venueExecution:undefined,diningMealProgress:undefined,
    residentialRestProgress:undefined,residentialCookingProgress:undefined,
    residentialMealProgress:undefined,sanitationProgress:undefined,medicalVisitProgress:undefined,
    socialRecoveryProgress:undefined,groceryVisit:undefined};
}
export function sameExecutionIntent(agent:PopulationAgent,decision:NpcDecision|undefined,
  target:PopulationDestination|null,location:PopulationLocation|null,reaction:PopulationAgent["reaction"]):boolean{
  const previous=agent.effectiveDecision,old=agent.destination,owner=location?.endpoint.destination;
  const same=(a:PopulationDestination,b:PopulationDestination)=>a.kind===b.kind&&a.districtId===b.districtId&&
    a.locationSlug===b.locationSlug&&a.landmarkId===b.landmarkId;
  const localBukaOwner =
    !!agent.bukaVisit &&
    target?.kind === "district" &&
    target.districtId === "olaiya" &&
    !target.locationSlug &&
    !target.landmarkId;
  const ownershipMatches = !!target && (owner ? same(owner,target) : localBukaOwner);
  return !!previous&&!!decision&&!!old&&!!target&&ownershipMatches&&!location?.journey&&
    reaction!=="safety"&&reaction!=="closure"&&previous.activity===decision.activity&&
    previous.reason===decision.reason&&previous.startedAt===decision.startedAt&&previous.place===decision.place&&
    same(old,target);
}
