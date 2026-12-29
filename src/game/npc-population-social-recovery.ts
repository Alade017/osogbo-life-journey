import type { PopulationAgent, PopulationRuntime } from "./npc-population-runtime";
import type { PopulationDestination } from "./npc-population-movement";
import type { WalkPoint } from "./grid-walk-path";
import { samePopulationScene } from "./npc-population-scene";
import { initialPopulationRelationship, applyPopulationSocialAction, type PopulationRelationship,
  type PopulationSocialAction } from "./npc-population-social";
import { recoverVerifiedNpcSocialNeeds } from "./npc-population-needs";

export type SocialRecoveryProgress = Readonly<{
  session:string; key:string; decisionMinute:number; lastMinute:number; verifiedMinutes:number;
}>;
type Participant = Readonly<{npcId:string; position:WalkPoint; available:boolean; moving:boolean; talking:boolean; facingPartner:boolean}>;
const minute=(state:PopulationRuntime)=>(state.time.day-1)*1440+state.time.hour*60+state.time.minute;
const owns=(agent:PopulationAgent,scene:PopulationDestination)=>{
  if(agent.identity.source!=="generated"||!agent.location||agent.location.journey||
    agent.reaction==="safety"||agent.reaction==="closure"||!agent.destination)return false;
  const owner=agent.location.endpoint.destination;
  if(samePopulationScene(owner,scene)&&samePopulationScene(agent.destination,scene))return true;
  // Neighborhood conversations happen before a same-district venue trip starts.
  // The district remains the authoritative scene owner while the venue is only the
  // NPC's next destination; cross-district destinations and active journeys are rejected.
  return scene.kind==="district"&&owner.kind==="district"&&
    owner.districtId===scene.districtId&&samePopulationScene(owner,scene)&&
    agent.destination.kind==="venue"&&agent.destination.districtId===scene.districtId;
};
const socialIntent=(agent:PopulationAgent)=>agent.effectiveDecision?.activity==="socialize"||agent.effectiveDecision?.activity==="recreation";
const validParticipant=(p:Participant)=>p.available&&!p.moving&&p.talking&&p.facingPartner&&p.position.every(Number.isFinite);
export function clearSocialRecovery(state:PopulationRuntime,npcId:string,session:string):PopulationRuntime{
  const agent=state.agents.find(a=>a.identity.id===npcId);
  if(!agent?.socialRecoveryProgress||agent.socialRecoveryProgress.session!==session)return state;
  return {...state,agents:state.agents.map(a=>a===agent?{...a,socialRecoveryProgress:undefined}:a)};
}
/** A pair of mounted actors must both confirm the same conversation. Player
 * relationships are never modified by this independent NPC relationship map.
 */
export function observeNpcConversation(state:PopulationRuntime,args:Readonly<{
  session:string;minute:number;scene:PopulationDestination;active:boolean;
  first:Participant;second:Participant;maxDistance:number;action:PopulationSocialAction;
}>):PopulationRuntime{
  const first=state.agents.find(a=>a.identity.id===args.first.npcId);
  const second=state.agents.find(a=>a.identity.id===args.second.npcId);
  const now=minute(state);
  const clear=()=>clearSocialRecovery(clearSocialRecovery(state,args.first.npcId,args.session),args.second.npcId,args.session);
  if(!first||!second||first===second||!args.active||!args.session.trim()||args.minute!==now||
    !owns(first,args.scene)||!owns(second,args.scene)||!samePopulationScene(first.destination!,second.destination!)||!socialIntent(first)||!socialIntent(second)||
    !validParticipant(args.first)||!validParticipant(args.second)||
    !Number.isFinite(args.maxDistance)||args.maxDistance<=0||args.maxDistance>3||
    Math.hypot(args.first.position[0]-args.second.position[0],args.first.position[1]-args.second.position[1])>args.maxDistance)return clear();
  const key=JSON.stringify(["conversation",...[first.identity.id,second.identity.id].sort()]);
  // One interaction per actor per observed minute, even across different partners.
  const update=(agent:PopulationAgent,partner:PopulationAgent):PopulationAgent=>{
    const decision=agent.effectiveDecision!;
    const old=agent.socialRecoveryProgress;
    const same=old?.session===args.session&&old.key===key&&old.decisionMinute===decision.startedAt;
    if(old?.lastMinute===now)return agent;
    const continuous=same&&old.lastMinute===now-1;
    const credit=continuous&&now>(agent.lastVerifiedSocialMinute??-1);
    const relationships=agent.peerRelationships??{};
    const relation=relationships[partner.identity.id]??initialPopulationRelationship();
    // Reuse existing personality, cooldown, acceptance and bounded memories.
    const result=credit?applyPopulationSocialAction({npc:partner.identity,relationship:relation,action:args.action,time:state.time,
      context:{sameScene:true,nearby:true,available:true,moving:false}}):null;
    const nextRelationships=result&&result.relationship!==relation?{...relationships,[partner.identity.id]:result.relationship}:relationships;
    return {...agent,peerRelationships:nextRelationships,
      needs:credit?recoverVerifiedNpcSocialNeeds(agent.needs,"socialize",1):agent.needs,
      lastVerifiedSocialMinute:credit?now:agent.lastVerifiedSocialMinute,
      socialRecoveryProgress:{session:args.session,key,decisionMinute:decision.startedAt,lastMinute:now,
        verifiedMinutes:continuous?old.verifiedMinutes+1:0}};
  };
  // Do not allow asymmetric partner switching to claim overlapping conversations.
  if([first,second].some(a=>a.socialRecoveryProgress?.lastMinute===now&&a.socialRecoveryProgress.key!==key))return state;
  const a=update(first,second),b=update(second,first);
  if(a===first&&b===second)return state;
  return {...state,agents:state.agents.map(item=>item===first?a:item===second?b:item)};
}

export type RecreationStation = Readonly<{
  id:string;scene:PopulationDestination;anchor:WalkPoint;
  activity:"dance"|"sit"|"watch"|"read"|"exercise";available:boolean;
}>;
/** Only an actual venue adapter supplies a compatible recreation station. A map
 * landmark or a scheduled visit cannot grant mood recovery on its own.
 */
export function observeNpcRecreation(state:PopulationRuntime,npcId:string,args:Readonly<{
  session:string;minute:number;active:boolean;station:RecreationStation;position:WalkPoint;
  activity:RecreationStation["activity"]|null;reservedForNpcId:string|null;moving:boolean;
}>):PopulationRuntime{
  const agent=state.agents.find(a=>a.identity.id===npcId),now=minute(state),station=args.station;
  const clear=()=>clearSocialRecovery(state,npcId,args.session);
  if(!agent||!owns(agent,station.scene)||agent.effectiveDecision?.activity!=="recreation"||
    !args.active||!args.session.trim()||args.minute!==now||!station.id.trim()||!station.available||
    args.reservedForNpcId!==npcId||args.activity!==station.activity||args.moving||
    !args.position.every(Number.isFinite)||!station.anchor.every(Number.isFinite)||
    Math.hypot(args.position[0]-station.anchor[0],args.position[1]-station.anchor[1])>0.15)return clear();
  const key=JSON.stringify(["recreation",station.scene,station.id,station.activity]);
  if(state.agents.some(a=>a!==agent&&a.socialRecoveryProgress?.key===key&&a.socialRecoveryProgress.lastMinute>=now-1))return clear();
  const old=agent.socialRecoveryProgress,decision=agent.effectiveDecision;
  if(old?.lastMinute===now)return state;
  const continuous=old?.session===args.session&&old.key===key&&old.decisionMinute===decision.startedAt&&old.lastMinute===now-1;
  const credit=continuous&&now>(agent.lastVerifiedSocialMinute??-1);
  return {...state,agents:state.agents.map(a=>a===agent?{...a,
    needs:credit?recoverVerifiedNpcSocialNeeds(a.needs,"recreation",1):a.needs,
    lastVerifiedSocialMinute:credit?now:a.lastVerifiedSocialMinute,
    socialRecoveryProgress:{session:args.session,key,decisionMinute:decision.startedAt,lastMinute:now,
      verifiedMinutes:continuous?old.verifiedMinutes+1:0}}:a)};
}
export type NpcPeerRelationships=Readonly<Record<string,PopulationRelationship>>;
