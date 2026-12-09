import type { PopulationRuntime } from "./npc-population-runtime";
import type { PopulationDestination } from "./npc-population-movement";
import type { WalkPoint } from "./grid-walk-path";
import { samePopulationScene } from "./npc-population-scene";
import { applyNpcEconomyEvent } from "./npc-population-economy";
import type { PopulationCommandResult } from "./npc-population-commands";

export type MedicalTreatmentOffer=Readonly<{
  id:string;facilityId:string;price:number;durationMinutes:number;healthRestore:number;available:boolean;
}>;
export type MedicalVisitProgress=Readonly<{
  session:string;facilityId:string;staffId:string;offerId:string;decisionMinute:number;
  phase:"reception"|"waiting"|"treatment"|"discharged";startedMinute:number;lastMinute:number;
  price:number;durationMinutes:number;healthRestore:number;
}>;
export type MedicalVisitObservation=Readonly<{
  session:string;minute:number;facilityId:string;scene:PopulationDestination;
  phase:"reception"|"waiting"|"treatment";position:WalkPoint;target:WalkPoint;
  staffId:string;staffAvailable:boolean;reservedForNpcId:string|null;active:boolean;
}>;
function validOffer(offer:MedicalTreatmentOffer){
  return !!offer.id.trim()&&!!offer.facilityId.trim()&&offer.available&&
    Number.isSafeInteger(offer.price)&&offer.price>=0&&
    Number.isSafeInteger(offer.durationMinutes)&&offer.durationMinutes>0&&offer.durationMinutes<=1440&&
    Number.isFinite(offer.healthRestore)&&offer.healthRestore>0&&offer.healthRestore<=100;
}
export function clearMedicalVisit(state:PopulationRuntime,npcId:string,session:string):PopulationRuntime{
  const agent=state.agents.find(a=>a.identity.id===npcId);
  if(!agent?.medicalVisitProgress||agent.medicalVisitProgress.session!==session)return state;
  return {...state,agents:state.agents.map(a=>a===agent?{...a,medicalVisitProgress:undefined}:a)};
}
/** No production offers are invented. The mounted medical adapter must supply
 * a configured treatment offer, real facility/staff assignment, exclusive
 * reservation, and actual arrival at each authored station.
 */
export function observeMedicalVisit(state:PopulationRuntime,npcId:string,offer:MedicalTreatmentOffer,
  observation:MedicalVisitObservation):PopulationCommandResult{
  const agent=state.agents.find(a=>a.identity.id===npcId),decision=agent?.effectiveDecision;
  const now=(state.time.day-1)*1440+state.time.hour*60+state.time.minute;
  const reject=(message:string,clear=false):PopulationCommandResult=>({accepted:false,message,
    state:clear?clearMedicalVisit(state,npcId,observation.session):state});
  if(!agent||agent.identity.source!=="generated"||!agent.location||agent.location.journey||
    !agent.destination||!samePopulationScene(agent.location.endpoint.destination,observation.scene)||
    !samePopulationScene(agent.destination,observation.scene)||decision?.activity!=="medical-care"||
    agent.reaction==="safety"||agent.reaction==="closure"||now<decision.startedAt||
    !validOffer(offer)||offer.facilityId!==observation.facilityId||
    observation.scene.kind!=="venue"||observation.scene.landmarkId!==offer.facilityId||
    !observation.active||!observation.staffAvailable||!observation.staffId.trim()||
    !observation.session.trim()||observation.minute!==now||observation.reservedForNpcId!==npcId||
    !observation.position.every(Number.isFinite)||!observation.target.every(Number.isFinite)||
    Math.hypot(observation.position[0]-observation.target[0],observation.position[1]-observation.target[1])>0.15||
    !Number.isFinite(agent.needs.health)||agent.needs.health<0||agent.needs.health>=100)
    return reject("Medical visit not confirmed.",true);
  const id=JSON.stringify([npcId,"medical",decision.startedAt]);
  if(agent.completedMedicalIds?.includes(id))return reject("Treatment already completed.");
  if(offer.price>agent.budget.cash)return reject("Treatment is unaffordable.",true);
  const previous=agent.medicalVisitProgress;
  const matching=previous?.session===observation.session&&previous.facilityId===offer.facilityId&&
    previous.offerId===offer.id&&previous.staffId===observation.staffId&&previous.decisionMinute===decision.startedAt&&
    previous.price===offer.price&&previous.durationMinutes===offer.durationMinutes&&previous.healthRestore===offer.healthRestore;
  const progress=(phase:MedicalVisitProgress["phase"],startedMinute:number):MedicalVisitProgress=>({
    session:observation.session,facilityId:offer.facilityId,staffId:observation.staffId,offerId:offer.id,
    decisionMinute:decision.startedAt,phase,startedMinute,lastMinute:now,price:offer.price,
    durationMinutes:offer.durationMinutes,healthRestore:offer.healthRestore});
  const update=(visit:MedicalVisitProgress):PopulationCommandResult=>({accepted:true,message:"Medical visit updated.",
    state:{...state,agents:state.agents.map(a=>a===agent?{...a,medicalVisitProgress:visit}:a)}});
  if(observation.phase==="reception"){
    if(matching&&previous.phase!=="reception")return reject("Reception already completed.");
    return update(progress("reception",matching?previous.startedMinute:now));
  }
  if(!matching||previous.phase==="discharged")return reject("Check in before treatment.",true);
  if(observation.phase==="waiting"){
    if(previous.phase!=="reception"&&previous.phase!=="waiting")return reject("Invalid waiting transition.",true);
    return update(progress("waiting",previous.phase==="waiting"?previous.startedMinute:now));
  }
  if(previous.phase!=="waiting"&&previous.phase!=="treatment")return reject("Wait before treatment.",true);
  if(state.agents.some(a=>a!==agent&&a.medicalVisitProgress?.phase==="treatment"&&
    a.medicalVisitProgress.staffId===observation.staffId&&a.medicalVisitProgress.lastMinute>=now-1))
    return reject("Medical staff already occupied.");
  if(previous.phase==="treatment"&&previous.lastMinute===now)return {state,accepted:true,message:"Already observed."};
  const start=previous.phase==="treatment"&&previous.lastMinute===now-1?previous.startedMinute:now;
  if(now-start<offer.durationMinutes)return update(progress("treatment",start));
  if(now<=(agent.lastMedicalCompletionMinute??-1))return reject("Stale treatment completion.",true);
  const payment=offer.price===0?{accepted:true,budget:agent.budget}:
    applyNpcEconomyEvent(agent.identity,agent.budget,{id,minute:now,kind:"expense",category:"medical",amount:offer.price});
  if(!payment.accepted)return reject("Treatment payment rejected.",true);
  return {accepted:true,message:"Treatment completed.",state:{...state,agents:state.agents.map(a=>a===agent?{
    ...a,budget:payment.budget,needs:Object.freeze({...a.needs,health:Math.min(100,a.needs.health+offer.healthRestore)}),
    medicalVisitProgress:progress("discharged",start),completedMedicalIds:[...(a.completedMedicalIds??[]),id],
    lastMedicalCompletionMinute:now}:a)}};
}
