import { describe, it, expect } from "vitest";
import { createPopulationRuntime, type PopulationRuntime } from "@/game/npc-population-runtime";
import { INITIAL_GAME_TIME, advanceGameTime } from "@/lib/game-time";
import { observeResidentialRest, clearResidentialRestProgress, type ResidentialRestObservation } from "@/game/npc-population-rest-observer";
import type { ResidentialRestAssignment } from "@/game/npc-population-residential-rest";
const base = createPopulationRuntime("player", INITIAL_GAME_TIME);
const npc = base.agents[0]!;
const scene = { kind:"district", districtId:npc.identity.homeDistrictId ?? "test", locationSlug:null, landmarkId:null } as const;
const start = (base.time.day-1)*1440 + base.time.hour*60 + base.time.minute;
const agent = { ...npc, needs:{...npc.needs,energy:50}, destination:scene,
  location:{endpoint:{destination:scene,accessCell:[0,0] as const},journey:null},
  residentialVisit:{residenceId:"test-home",householdId:"test-household",lotId:"test-lot",
    districtId:scene.districtId,sceneSlug:"test-scene",obstacleId:"test-obstacle",houseTypeId:"npc-standard",
    floor:0,phase:"inside" as const,decisionMinute:start,enteredMinute:start,lastTransitionMinute:start},
  effectiveDecision:{activity:"sleep",place:"home",reason:"schedule",startedAt:start} as const };
const initial:PopulationRuntime = {...base,agents:[agent]};
const assignment:ResidentialRestAssignment = {npcId:npc.identity.id,activity:"sleep",decisionMinute:start,route:[[1,1]],
  station:{id:"bed",residenceId:"test-home",scene,kind:"bed",access:"private",authorizedNpcIds:[npc.identity.id],
    approach:[1,1],anchor:[1,0.5,2],facing:0}};
const observe = (state:PopulationRuntime, offset:number, patch:Partial<ResidentialRestObservation>={}, plan=assignment) =>
  observeResidentialRest({...state,time:advanceGameTime(base.time,offset)},plan,{
    session:"mount",minute:start+offset,station:plan.station,anchor:plan.station.anchor,facing:plan.station.facing,
    pose:plan.activity,stationAvailable:true,reservedForNpcId:npc.identity.id,active:true,...patch});
describe("verified residential energy recovery",()=>{
  it("credits only a consecutive minute at a real authorized anchor and preserves other needs",()=>{
    const first=observe(initial,0), second=observe(first,1);
    expect(first.agents[0]?.needs.energy).toBe(50);
    expect(second.agents[0]?.needs.energy).toBeCloseTo(50.3);
    expect(second.agents[0]?.needs).toEqual({...agent.needs,energy:second.agents[0]?.needs.energy});
    expect(second.agents[0]?.residentialRestProgress?.verifiedMinutes).toBe(1);
    expect(observe(second,1).agents[0]?.needs.energy).toBe(second.agents[0]?.needs.energy);
  });
  it("rejects unavailable, unreserved, unauthorized, moving and misaligned observations",()=>{
    const first=observe(initial,0);
    for(const patch of [{active:false},{stationAvailable:false},{reservedForNpcId:null},{pose:"wake" as const},
      {anchor:[9,9,9] as const},{facing:Math.PI},{station:{...assignment.station,authorizedNpcIds:[]}}]){
      const next=observe(first,1,patch);
      expect(next.agents[0]?.needs.energy).toBe(50);
      expect(next.agents[0]?.residentialRestProgress).toBeUndefined();
    }
  });
  it("does not credit missed minutes, remounts, duplicate or rewound minutes",()=>{
    const first=observe(initial,0), second=observe(first,1);
    expect(observe(first,4).agents[0]?.needs.energy).toBe(50);
    expect(observe(first,1,{session:"new"}).agents[0]?.needs.energy).toBe(50);
    const cleared=clearResidentialRestProgress(second,npc.identity.id,"mount");
    const replay=observe(observe(cleared,0),1);
    expect(replay.agents[0]?.needs.energy).toBe(second.agents[0]?.needs.energy);
  });
  it("does not recover energy before entry is confirmed or after exit begins",()=>{
    const entering:PopulationRuntime={...initial,agents:[{...agent,residentialVisit:{...agent.residentialVisit!,phase:"entering"}}]};
    const exiting:PopulationRuntime={...initial,agents:[{...agent,residentialVisit:{...agent.residentialVisit!,phase:"exiting"}}]};
    expect(observe(entering,1).agents[0]?.needs.energy).toBe(50);
    expect(observe(exiting,1).agents[0]?.needs.energy).toBe(50);
  });
  it("uses the existing seated recovery rate and caps at 100",()=>{
    const rest:ResidentialRestAssignment={...assignment,activity:"rest",station:{...assignment.station,kind:"seat",access:"shared"}};
    const seated:PopulationRuntime={...initial,agents:[{...agent,effectiveDecision:{...agent.effectiveDecision,activity:"rest"}}]};
    expect(observe(observe(seated,0,{},rest),1,{},rest).agents[0]?.needs.energy).toBeCloseTo(50.1);
    const full:PopulationRuntime={...initial,agents:[{...agent,needs:{...agent.needs,energy:99.9}}]};
    expect(observe(observe(full,0),1).agents[0]?.needs.energy).toBe(100);
  });
});
