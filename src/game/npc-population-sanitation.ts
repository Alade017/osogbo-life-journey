import { ACTION_CATALOG } from "@/lib/life-simulation";
import type { PopulationRuntime, PopulationAgent } from "./npc-population-runtime";
import type { PopulationDestination } from "./npc-population-movement";
import type { WalkPoint } from "./grid-walk-path";
import { samePopulationScene } from "./npc-population-scene";

export type SanitationAction = "shower" | "wash_hands" | "toilet";
export type SanitationStation = Readonly<{
  id: string; facilityId: string; residenceId?: string; scene: PopulationDestination;
  kind: "shower" | "basin" | "toilet"; authorizedNpcIds: readonly string[];
  privateUse: boolean; approach: WalkPoint; anchor: readonly [number,number,number];
}>;
export type SanitationAssignment = Readonly<{
  npcId: string; station: SanitationStation; action: SanitationAction;
  decisionMinute: number; route: readonly WalkPoint[];
}>;
export type SanitationProgress = Readonly<{
  session:string; facilityId:string; stationId:string; action:SanitationAction;
  decisionMinute:number; startedMinute:number; lastMinute:number;
}>;
export function sanitationActionEligible(agent: PopulationAgent, station: SanitationStation, action: SanitationAction): boolean {
  const activity=agent.effectiveDecision?.activity;
  return station.authorizedNpcIds.includes(agent.identity.id) &&
    (action==="toilet" ? activity==="toilet" && station.kind==="toilet" && station.privateUse :
      action==="shower" ? activity==="wash" && station.kind==="shower" && station.privateUse :
      activity==="wash" && station.kind==="basin");
}
export function planPopulationSanitation(args:{
  agent:PopulationAgent; scene:PopulationDestination; stations:readonly SanitationStation[];
  position:WalkPoint; reservedIds:ReadonlySet<string>;
  canWalk:(p:WalkPoint)=>boolean; route:(from:WalkPoint,to:WalkPoint)=>readonly WalkPoint[]|null;
}):SanitationAssignment|null {
  const {agent,scene}=args,decision=agent.effectiveDecision;
  if(agent.identity.source!=="generated"||!agent.location||agent.location.journey||!agent.destination||
    !samePopulationScene(agent.location.endpoint.destination,scene)||!samePopulationScene(agent.destination,scene)||
    !decision||!["wash","toilet"].includes(decision.activity)||agent.reaction==="safety"||agent.reaction==="closure"||
    !args.position.every(Number.isFinite)||!args.canWalk(args.position))return null;
  const actions:readonly SanitationAction[]=decision.activity==="toilet"?["toilet"]:["shower","wash_hands"];
  for(const action of actions){
    const choices=args.stations.flatMap(station=>{
      if(!station.id.trim()||!station.facilityId.trim()||args.stations.filter(s=>s.id===station.id).length!==1||
        !samePopulationScene(station.scene,scene)||!sanitationActionEligible(agent,station,action)||
        args.reservedIds.has(station.id)||!station.anchor.every(Number.isFinite)||
        !station.approach.every(Number.isFinite)||!args.canWalk(station.approach))return [];
      const route=args.route(args.position,station.approach),end=route?.at(-1);
      if(!route?.length||!end||!route.every(p=>p.every(Number.isFinite)&&args.canWalk(p))||
        Math.hypot(end[0]-station.approach[0],end[1]-station.approach[1])>0.15)return [];
      return [{station,route,length:route.reduce((sum,p,i)=>{const prev=i?route[i-1]!:args.position;return sum+Math.hypot(p[0]-prev[0],p[1]-prev[1]);},0)}];
    }).sort((a,b)=>a.length-b.length||a.station.id.localeCompare(b.station.id));
    const selected=choices[0];if(selected)return {npcId:agent.identity.id,station:selected.station,action,
      decisionMinute:decision.startedAt,route:selected.route};
  }
  return null;
}
export function clearSanitationProgress(state:PopulationRuntime,npcId:string,session:string):PopulationRuntime{
  const agent=state.agents.find(a=>a.identity.id===npcId);
  if(!agent?.sanitationProgress||agent.sanitationProgress.session!==session)return state;
  return {...state,agents:state.agents.map(a=>a===agent?{...a,sanitationProgress:undefined}:a)};
}
/** Local observer; a real mounted adapter must provide authorization, privacy,
 * reservation, actual position and active animation. No player RPCs are called.
 * Existing game action durations/effects are used, not inferred from scenery.
 */
export function observePopulationSanitation(state:PopulationRuntime,assignment:SanitationAssignment,observation:Readonly<{
  session:string;minute:number;station:SanitationStation;anchor:readonly [number,number,number];
  action:SanitationAction|null;active:boolean;available:boolean;reservedForNpcId:string|null;privacyConfirmed:boolean;
}>):PopulationRuntime{
  const npcId=assignment.npcId,agent=state.agents.find(a=>a.identity.id===npcId),decision=agent?.effectiveDecision;
  const now=(state.time.day-1)*1440+state.time.hour*60+state.time.minute;
  const station=observation.station,planned=assignment.station,action=assignment.action;
  const clear=()=>clearSanitationProgress(state,npcId,observation.session);
  if(!agent||agent.identity.source!=="generated"||!agent.location||agent.location.journey||!agent.destination||
    !samePopulationScene(agent.location.endpoint.destination,planned.scene)||!samePopulationScene(agent.destination,planned.scene)||
    !samePopulationScene(station.scene,planned.scene)||
    (planned.residenceId !== undefined && (
      !agent.residentialVisit ||
      agent.residentialVisit.phase !== "inside" ||
      agent.residentialVisit.residenceId !== planned.residenceId ||
      station.residenceId !== planned.residenceId
    ))||
    !decision||decision.startedAt!==assignment.decisionMinute||
    now<decision.startedAt||agent.reaction==="safety"||agent.reaction==="closure"||
    !observation.active||!observation.available||!observation.session.trim()||observation.minute!==now||
    observation.reservedForNpcId!==npcId||observation.action!==action||
    station.id!==planned.id||station.facilityId!==planned.facilityId||
    station.residenceId!==planned.residenceId||station.kind!==planned.kind||
    station.privateUse!==planned.privateUse||!sanitationActionEligible(agent,station,action)||
    !sanitationActionEligible(agent,planned,action)||(station.privateUse&&!observation.privacyConfirmed)||
    !station.anchor.every(Number.isFinite)||!planned.anchor.every(Number.isFinite)||!observation.anchor.every(Number.isFinite)||
    Math.hypot(...station.anchor.map((v,i)=>v-planned.anchor[i]!))>0.001||
    Math.hypot(...observation.anchor.map((v,i)=>v-station.anchor[i]!))>0.15)return clear();
  const id=JSON.stringify([npcId,"sanitation",action,decision.startedAt]);
  if(agent.completedSanitationIds?.includes(id))return clear();
  if(state.agents.some(a=>a!==agent&&a.sanitationProgress?.facilityId===station.facilityId&&
    a.sanitationProgress.stationId===station.id&&a.sanitationProgress.lastMinute>=now-1))return clear();
  const old=agent.sanitationProgress;
  const same=old?.session===observation.session&&old.facilityId===station.facilityId&&old.stationId===station.id&&
    old.action===action&&old.decisionMinute===decision.startedAt;
  if(same&&old.lastMinute===now)return state;
  const start=same&&old.lastMinute===now-1?old.startedMinute:now;
  const progress:SanitationProgress={session:observation.session,facilityId:station.facilityId,stationId:station.id,
    action,decisionMinute:decision.startedAt,startedMinute:start,lastMinute:now};
  const definition=ACTION_CATALOG[action];
  if(now-start<definition.durationMinutes)return {...state,agents:state.agents.map(a=>a===agent?{...a,sanitationProgress:progress}:a)};
  const key=action==="toilet"?"bladder":"hygiene";
  const amount=definition.needs[key]??0;
  if(!Number.isFinite(amount)||amount<=0||!Number.isFinite(agent.needs[key])||agent.needs[key]<0||
    agent.needs[key]>100||now<=(agent.lastSanitationCompletionMinute??-1))return clear();
  return {...state,agents:state.agents.map(a=>a===agent?{...a,
    needs:Object.freeze({...a.needs,[key]:Math.min(100,a.needs[key]+amount)}),
    sanitationProgress:undefined,completedSanitationIds:[...(a.completedSanitationIds??[]),id],
    lastSanitationCompletionMinute:now}:a)};
}
