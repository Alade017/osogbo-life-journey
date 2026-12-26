import { describe, it, expect } from "vitest";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { planResidentialRest, type ResidentialRestStation } from "@/game/npc-population-residential-rest";
import type { WalkPoint } from "@/game/grid-walk-path";
const base = createPopulationRuntime("player", INITIAL_GAME_TIME);
const npc = base.agents[0]!;
const scene = {kind:"district",districtId:npc.identity.homeDistrictId ?? "test",locationSlug:null,landmarkId:null} as const;
const agent = {...npc,destination:scene,location:{endpoint:{destination:scene,accessCell:[0,0] as const},journey:null},
  effectiveDecision:{activity:"sleep",place:"home",reason:"schedule",startedAt:0} as const};
const bed:ResidentialRestStation = {id:"test-bed",residenceId:"test-residence",scene,kind:"bed",access:"private",
  authorizedNpcIds:[npc.identity.id],approach:[1,1],anchor:[1,0.5,2],facing:0};
const args = {agent,scene,stations:[bed],position:[0,0] as WalkPoint,reservedStationIds:new Set<string>(),
  canWalk:()=>true,route:(_from:WalkPoint,to:WalkPoint)=>[to]};
describe("NPC residential station authorization",()=>{
  it("plans only an explicitly authorized and reachable bed",()=>{
    expect(planResidentialRest(args)?.station.id).toBe(bed.id);
    expect(planResidentialRest({...args,stations:[]})).toBeNull();
    expect(planResidentialRest({...args,stations:[{...bed,authorizedNpcIds:[]}]})).toBeNull();
    expect(planResidentialRest({...args,stations:[{...bed,access:"shared"}]})).toBeNull();
    expect(planResidentialRest({...args,reservedStationIds:new Set([bed.id])})).toBeNull();
    expect(planResidentialRest({...args,route:()=>null})).toBeNull();
  });
  it("does not permit sleep at shared courtyard seats",()=>{
    const seat:ResidentialRestStation={...bed,kind:"seat",access:"shared"};
    expect(planResidentialRest({...args,stations:[seat]})).toBeNull();
    expect(planResidentialRest({...args,stations:[seat],agent:{...agent,effectiveDecision:{...agent.effectiveDecision,activity:"rest"}}})?.activity).toBe("rest");
  });
  it("does not infer station access from a district match or duplicate fixture ID",()=>{
    expect(planResidentialRest({...args,stations:[bed,bed]})).toBeNull();
    expect(planResidentialRest({...args,agent:{...agent,location:null}})).toBeNull();
  });
});
