import type { PopulationAgent, PopulationRuntime } from "./npc-population-runtime";
import { confirmPopulationVenueArrival, sameVenueExecution, type PopulationVenueExecution } from "./npc-population-scene";
import { runtimeConsumeNpcMeal } from "./npc-population-consumption";
import { purchaseAtPopulationDiningStation } from "./npc-population-food-execution";
import type { PopulationFoodCatalogueRow, PopulationFoodShopAccess } from "./npc-population-food-catalogue";
import type { WalkPoint } from "./grid-walk-path";

export type DiningMealProgress = Readonly<{
  session: string; fixtureId: string; decisionMinute: number; itemId: string;
  startedMinute: number; lastMinute: number;
}>;
export function eligibleDiningMeal(agent: PopulationAgent) {
  return agent.foodInventory?.find(item => item.preparation === "consumable" &&
    Number.isSafeInteger(item.quantity) && item.quantity > 0 && item.mealEffect &&
    Number.isInteger(item.mealEffect.durationMinutes) && item.mealEffect.durationMinutes >= 1 &&
    item.mealEffect.durationMinutes <= 60 && Number.isInteger(item.mealEffect.hungerRestore) &&
    item.mealEffect.hungerRestore > 0 && item.mealEffect.hungerRestore <= 100);
}
export function clearDiningMealProgress(state: PopulationRuntime, npcId: string, session: string): PopulationRuntime {
  const agent = state.agents.find(a => a.identity.id === npcId);
  if (!agent?.diningMealProgress || agent.diningMealProgress.session !== session) return state;
  return { ...state, agents: state.agents.map(a => a === agent ? {...a, diningMealProgress: undefined} : a) };
}
export function observeDiningMeal(
  state: PopulationRuntime, execution: PopulationVenueExecution,
  observation: Readonly<{session:string; minute:number; position:WalkPoint; stationAvailable:boolean}>,
  access: PopulationFoodShopAccess | null | undefined, rows: readonly PopulationFoodCatalogueRow[] | undefined,
): PopulationRuntime {
  const npcId=execution.assignment.npcId;
  const agent=state.agents.find(a=>a.identity.id===npcId), current=agent?.venueExecution, decision=agent?.effectiveDecision;
  const now=(state.time.day-1)*1440+state.time.hour*60+state.time.minute;
  if(!agent || agent.identity.source!=="generated" ||
    !current || current.activity!=="eat" || current.startedAt===null ||
    decision?.activity!=="eat" || current.decisionMinute!==decision.startedAt ||
    !sameVenueExecution(current,execution) || observation.minute!==now ||
    agent.reaction==="safety" || agent.reaction==="closure" || !observation.session ||
    !observation.stationAvailable || !observation.position.every(Number.isFinite) ||
    Math.hypot(observation.position[0]-current.assignment.target[0],observation.position[1]-current.assignment.target[1])>0.15 ||
    !confirmPopulationVenueArrival(current,agent,observation.position,state.time,true))
    return clearDiningMealProgress(state,npcId,observation.session);
  const id=JSON.stringify([npcId,"meal",decision.startedAt]);
  if(agent.completedMealIds?.includes(id)||agent.needs.hunger>=100)
    return clearDiningMealProgress(state,npcId,observation.session);
  const purchased=(!eligibleDiningMeal(agent)&&access&&rows)?
    purchaseAtPopulationDiningStation(state,current,access,rows,observation.position,true,now):state;
  const latest=purchased.agents.find(a=>a.identity.id===npcId)!;
  const meal=eligibleDiningMeal(latest);
  if(!meal?.mealEffect)return clearDiningMealProgress(purchased,npcId,observation.session);
  const previous=latest.diningMealProgress;
  const matching=previous?.session===observation.session&&previous.fixtureId===current.assignment.fixtureId&&
    previous.decisionMinute===decision.startedAt&&previous.itemId===meal.itemId;
  if(matching&&previous.lastMinute===now)return purchased;
  const start=matching&&previous.lastMinute===now-1?previous.startedMinute:now;
  const progress:DiningMealProgress={session:observation.session,fixtureId:current.assignment.fixtureId,
    decisionMinute:decision.startedAt,itemId:meal.itemId,startedMinute:start,lastMinute:now};
  if(now-start>=meal.mealEffect.durationMinutes){
    const result=runtimeConsumeNpcMeal(purchased,npcId,{scene:current.scene,
      ...(latest.bukaVisit ? {
        zoneId: "zone-buka-stall",
        fixtureId: current.assignment.fixtureId,
        position: observation.position,
      } : {}),
      itemId:meal.itemId,decisionMinute:decision.startedAt,startedMinute:start,
      completedMinute:now,verifiedMinutes:now-start,completed:true,stationAvailable:true});
    return clearDiningMealProgress(result.state,npcId,observation.session);
  }
  return {...purchased,agents:purchased.agents.map(a=>a===latest?{...a,diningMealProgress:progress}:a)};
}
