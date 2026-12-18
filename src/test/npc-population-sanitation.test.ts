import {describe,it,expect} from "vitest";
import {createPopulationRuntime,type PopulationRuntime} from "@/game/npc-population-runtime";
import {INITIAL_GAME_TIME,advanceGameTime} from "@/lib/game-time";
import {planPopulationSanitation,observePopulationSanitation,type SanitationStation,type SanitationAssignment} from "@/game/npc-population-sanitation";
import {ACTION_CATALOG} from "@/lib/life-simulation";
import type {WalkPoint} from "@/game/grid-walk-path";
const base=createPopulationRuntime("player",INITIAL_GAME_TIME),npc=base.agents[0]!;
const scene={kind:"district",districtId:npc.identity.homeDistrictId??"test",locationSlug:null,landmarkId:null} as const;
const start=(base.time.day-1)*1440+base.time.hour*60+base.time.minute;
const agent={...npc,needs:{...npc.needs,bladder:10},destination:scene,
  location:{endpoint:{destination:scene,accessCell:[0,0] as const},journey:null},
  effectiveDecision:{activity:"toilet",place:"restroom",reason:"bladder",startedAt:start} as const};
const initial:PopulationRuntime={...base,agents:[agent]};
const station:SanitationStation={id:"test-toilet",facilityId:"test-facility",scene,kind:"toilet",privateUse:true,
  authorizedNpcIds:[npc.identity.id],approach:[1,1],anchor:[1,0.5,2]};
const args={agent,scene,stations:[station],position:[0,0] as WalkPoint,reservedIds:new Set<string>(),canWalk:()=>true,
  route:(_from:WalkPoint,to:WalkPoint)=>[to]};
const plan:SanitationAssignment={npcId:npc.identity.id,station,action:"toilet",decisionMinute:start,route:[[1,1]]};
const observe=(state:PopulationRuntime,offset:number,privacy=true)=>observePopulationSanitation(
  {...state,time:advanceGameTime(base.time,offset)},plan,{session:"mount",minute:start+offset,station,
    anchor:station.anchor,action:"toilet",active:true,available:true,reservedForNpcId:npc.identity.id,privacyConfirmed:privacy});
describe("verified NPC sanitation",()=>{
  it("requires an authorized private reachable toilet",()=>{
    expect(planPopulationSanitation(args)?.action).toBe("toilet");
    expect(planPopulationSanitation({...args,stations:[{...station,privateUse:false}]})).toBeNull();
    expect(planPopulationSanitation({...args,stations:[{...station,authorizedNpcIds:[]}]})).toBeNull();
    expect(planPopulationSanitation({...args,reservedIds:new Set([station.id])})).toBeNull();
  });
  it("credits the existing toilet effect only after continuous private use",()=>{
    let state=observe(initial,0);
    for(let i=1;i<=ACTION_CATALOG.toilet.durationMinutes;i++)state=observe(state,i);
    expect(state.agents[0]?.needs.bladder).toBe(75);
    expect(state.agents[0]?.needs.hygiene).toBe(agent.needs.hygiene);
    expect(observe(state,6).agents[0]?.needs.bladder).toBe(75);
  });
  it("requires a confirmed residential visit before crediting a home bathroom",()=>{
    const residentialStation:SanitationStation={...station,residenceId:"residence-1"};
    const residentialPlan:SanitationAssignment={...plan,station:residentialStation};
    const visit={residenceId:"residence-1",householdId:"household-1",lotId:"lot-1",districtId:scene.districtId,sceneSlug:"district-scene",obstacleId:"compound-1",houseTypeId:"npc-standard",floor:0 as const,phase:"inside" as const,decisionMinute:start,enteredMinute:start,lastTransitionMinute:start};
    const residentialAgent={...agent,residentialVisit:visit};
    const residentialState:PopulationRuntime={...base,agents:[residentialAgent]};
    const observation={session:"residential-mount",minute:start,station:residentialStation,anchor:residentialStation.anchor,action:"toilet" as const,active:true,available:true,reservedForNpcId:npc.identity.id,privacyConfirmed:true};
    const credited=observePopulationSanitation(residentialState,residentialPlan,observation);
    expect(credited.agents[0]?.sanitationProgress).toBeDefined();
    const entering:PopulationRuntime={...residentialState,agents:[{...residentialAgent,residentialVisit:{...visit,phase:"entering"}}]};
    expect(observePopulationSanitation(entering,residentialPlan,observation).agents[0]?.sanitationProgress).toBeUndefined();
  });
  it("rejects time jumps and loss of privacy",()=>{
    const first=observe(initial,0);
    expect(observe(first,5).agents[0]?.needs.bladder).toBe(10);
    expect(observe(first,1,false).agents[0]?.sanitationProgress).toBeUndefined();
  });
});
