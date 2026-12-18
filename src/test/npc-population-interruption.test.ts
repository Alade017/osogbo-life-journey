import {describe,it,expect} from "vitest";
import {createPopulationRuntime,advancePopulationRuntime,type PopulationRuntimeInputs} from "@/game/npc-population-runtime";
import {interruptPopulationExecution,sameExecutionIntent} from "@/game/npc-population-interruption";
import {INITIAL_GAME_TIME,advanceGameTime} from "@/lib/game-time";
const base=createPopulationRuntime("player",INITIAL_GAME_TIME),npc=base.agents[0]!;
const scene={kind:"district",districtId:npc.identity.homeDistrictId!,locationSlug:null,landmarkId:null} as const;
const now=(base.time.day-1)*1440+base.time.hour*60+base.time.minute;
const decision={activity:"eat",place:"home",reason:"hunger",startedAt:now} as const;
const agent={...npc,decision,effectiveDecision:decision,destination:scene,
  location:{endpoint:{destination:scene,accessCell:[0,0] as const},journey:null},
  needs:{...npc.needs,hunger:10},completedMealIds:["paid-meal"],lastVerifiedRestEnergyMinute:now,
  diningMealProgress:{session:"mount",fixtureId:"table",decisionMinute:now,itemId:"food",startedMinute:now,lastMinute:now},
  groceryVisit:{kind:"mall",leg:0,waypoint:0,position:[0,0],decisionMinute:now}};
const inputs:PopulationRuntimeInputs={planningOnly:true,isActive:()=>true,environmentAt:()=>({
  weather:"sunny",events:[],closedLocationSlugs:new Set(),unsafeDistrictIds:new Set()})};
describe("population emergency interruption",()=>{
  it("preserves confirmed ownership, receipts and needs while cancelling execution",()=>{
    const next=interruptPopulationExecution(agent);
    expect(next.diningMealProgress).toBeUndefined();
    expect(next.groceryVisit).toBeUndefined();
    expect(next.location).toBe(agent.location);
    expect(next.completedMealIds).toBe(agent.completedMealIds);
    expect(next.lastVerifiedRestEnergyMinute).toBe(now);
    expect(next.needs).toBe(agent.needs);
  });
  it("requires exact decision identity, safe stationary ownership and scene",()=>{
    expect(sameExecutionIntent(agent,decision,scene,agent.location,"routine")).toBe(true);
    expect(sameExecutionIntent(agent,{...decision,startedAt:now+1},scene,agent.location,"routine")).toBe(false);
    expect(sameExecutionIntent(agent,decision,scene,agent.location,"safety")).toBe(false);
    expect(sameExecutionIntent(agent,decision,scene,null,"routine")).toBe(false);
    // A missing target with an existing owner must fail closed without dereferencing null.
    expect(sameExecutionIntent(agent,undefined,null,agent.location,"safety")).toBe(false);
  });
  it("interrupts a meal on critical health and preserves previously earned state",()=>{
    const state={...base,agents:[{...agent,needs:{...agent.needs,health:10}}]};
    const next=advancePopulationRuntime(state,advanceGameTime(base.time,1),inputs).agents[0]!;
    expect(next.decision?.activity).toBe("medical-care");
    expect(next.diningMealProgress).toBeUndefined();
    expect(next.budget).toBe(agent.budget);
    expect(next.completedMealIds).toBe(agent.completedMealIds);
  });
  it("clears execution when an unsafe district blocks movement",()=>{
    const next=advancePopulationRuntime({...base,agents:[agent]},advanceGameTime(base.time,1),{
      ...inputs,environmentAt:()=>({...inputs.environmentAt(base.time),unsafeDistrictIds:new Set([scene.districtId])})}).agents[0]!;
    expect(next.reaction).toBe("safety");
    expect(next.effectiveDecision).toBeUndefined();
    expect(next.diningMealProgress).toBeUndefined();
    expect(next.location).toBe(agent.location);
  });
});
