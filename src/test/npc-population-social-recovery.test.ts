import {describe,it,expect} from "vitest";
import {createPopulationRuntime,type PopulationRuntime} from "@/game/npc-population-runtime";
import {INITIAL_GAME_TIME,advanceGameTime} from "@/lib/game-time";
import {observeNpcConversation,observeNpcRecreation} from "@/game/npc-population-social-recovery";
const base=createPopulationRuntime("player",INITIAL_GAME_TIME);
const scene={kind:"venue",districtId:"oke-fia",locationSlug:"neighborhood-play-park",landmarkId:"neighborhood-play-park"} as const;
const start=(base.time.day-1)*1440+base.time.hour*60+base.time.minute;
const agents=base.agents.slice(0,2).map(a=>({...a,needs:{...a.needs,social:30,mood:30},destination:scene,
  location:{endpoint:{destination:scene,accessCell:[0,0] as const},journey:null},
  effectiveDecision:{activity:"socialize",place:"park",reason:"social",startedAt:start} as const}));
const initial:PopulationRuntime={...base,agents};
const args={session:"mount",minute:start,scene,active:true,maxDistance:2,action:"greet" as const,
  first:{npcId:agents[0]!.identity.id,position:[0,0] as const,available:true,moving:false,talking:true,facingPartner:true},
  second:{npcId:agents[1]!.identity.id,position:[1,0] as const,available:true,moving:false,talking:true,facingPartner:true}};
const talk=(state:PopulationRuntime,offset:number,patch:Partial<typeof args>={})=>
  observeNpcConversation({...state,time:advanceGameTime(base.time,offset)},{...args,minute:start+offset,...patch});
describe("verified NPC social recovery",()=>{
  it("credits both actors after consecutive observations, without modifying player relationships",()=>{
    const first=talk(initial,0),second=talk(first,1);
    expect(first.agents[0]?.needs.social).toBe(30);
    expect(second.agents[0]?.needs.social).toBeGreaterThan(30);
    expect(second.agents[1]?.needs.mood).toBeGreaterThan(30);
    expect(second.agents[0]?.relationship).toBe(agents[0]?.relationship);
    expect(second.agents[0]?.peerRelationships?.[agents[1]!.identity.id]?.encounters).toBe(1);
    expect(talk(second,1).agents[0]?.needs).toBe(second.agents[0]?.needs);
  });
  it("rejects moving partners, missed minutes and inactive scenes",()=>{
    const first=talk(initial,0);
    expect(talk(first,1,{second:{...args.second,moving:true}}).agents[0]?.needs.social).toBe(30);
    expect(talk(first,1,{second:{...args.second,facingPartner:false}}).agents[0]?.needs.social).toBe(30);
    expect(talk(first,3).agents[0]?.needs.social).toBe(30);
    expect(talk(first,1,{active:false}).agents[0]?.socialRecoveryProgress).toBeUndefined();
  });
  it("credits a conversation while both residents still own the same district before a local venue trip", () => {
    const districtScene = { kind: "district", districtId: "oke-fia", locationSlug: null, landmarkId: null } as const;
    const districtAgents = agents.map((agent) => ({
      ...agent,
      location: { endpoint: { destination: districtScene, accessCell: [0, 0] as const }, journey: null },
    }));
    const districtInitial: PopulationRuntime = { ...base, agents: districtAgents };
    const observe = (state: PopulationRuntime, offset: number) =>
      observeNpcConversation(
        { ...state, time: advanceGameTime(base.time, offset) },
        { ...args, scene: districtScene, minute: start + offset },
      );
    const first = observe(districtInitial, 0);
    const second = observe(first, 1);
    expect(second.agents[0]?.needs.social).toBeGreaterThan(30);
  });

  it("requires actual recreation station use and gives no catch-up recovery",()=>{
    const state:PopulationRuntime={...initial,agents:[{...agents[0]!,effectiveDecision:{...agents[0]!.effectiveDecision,activity:"recreation"}}]};
    const station={id:"test-seat",scene,anchor:[0,0] as const,activity:"sit" as const,available:true};
    const observe=(s:PopulationRuntime,offset:number)=>observeNpcRecreation({...s,time:advanceGameTime(base.time,offset)},agents[0]!.identity.id,{
      session:"park",minute:start+offset,active:true,station,position:[0,0],activity:"sit",moving:false,reservedForNpcId:agents[0]!.identity.id});
    const first=observe(state,0);
    expect(observe(first,1).agents[0]?.needs.mood).toBeGreaterThan(30);
    expect(observe(first,4).agents[0]?.needs.mood).toBe(30);
  });
});
