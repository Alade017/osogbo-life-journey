import { describe, expect, it } from "vitest";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { INITIAL_GAME_TIME, advanceGameTime } from "@/lib/game-time";
import { observeDiningMeal, clearDiningMealProgress } from "@/game/npc-population-dining-observer";
import type { PopulationVenueExecution } from "@/game/npc-population-scene";
const base=createPopulationRuntime("player",INITIAL_GAME_TIME);
const npc=base.agents.find((item)=>item.identity.source==="generated")!;
const scene={kind:"venue",districtId:"riverside",locationSlug:"food-court",landmarkId:"food-court"} as const;
const minute=(base.time.day-1)*1440+base.time.hour*60+base.time.minute;
const execution:PopulationVenueExecution={scene,activity:"eat",startedAt:minute,decisionMinute:minute,assignment:{
  npcId:npc.identity.id,fixtureId:"table",task:{label:"Dine",motion:"Idle",fixtureKinds:["table"]},route:[[0,0]],target:[0,0]}};
const agent={...npc,destination:scene,location:{endpoint:{destination:scene,accessCell:[0,0] as const},journey:null},
  effectiveDecision:{activity:"eat",place:"home",reason:"schedule",startedAt:minute} as const,venueExecution:execution,
  needs:{...npc.needs,hunger:40},foodInventory:[{itemId:"meal",name:"Meal",quantity:2,preparation:"consumable" as const,mealEffect:{hungerRestore:35,durationMinutes:2}}]};
const initial={...base,agents:[agent]};
const observe=(state:import("@/game/npc-population-runtime").PopulationRuntime,offset:number,session="mount",available=true)=>
  observeDiningMeal({...state,time:advanceGameTime(base.time,offset)},execution,{session,minute:minute+offset,position:[0,0],stationAvailable:available},null,undefined);
describe("live dining observation",()=>{
  it("consumes only after consecutive observed minutes, once per decision",()=>{
    const first=observe(initial,0),second=observe(first,1),third=observe(second,2);
    expect(second.agents[0]?.foodInventory?.[0]?.quantity).toBe(2);
    expect(third.agents[0]?.foodInventory?.[0]?.quantity).toBe(1);
    expect(third.agents[0]?.needs.hunger).toBe(75);
    expect(observe(third,3).agents[0]?.foodInventory?.[0]?.quantity).toBe(1);
  });
  it("resets on clock gaps, remount and loss of station",()=>{
    const first=observe(initial,0);
    expect(observe(first,2).agents[0]?.diningMealProgress?.startedMinute).toBe(minute+2);
    expect(observe(first,1,"other").agents[0]?.diningMealProgress?.startedMinute).toBe(minute+1);
    expect(observe(first,1,"mount",false).agents[0]?.diningMealProgress).toBeUndefined();
    expect(clearDiningMealProgress(first,npc.identity.id,"mount").agents[0]?.diningMealProgress).toBeUndefined();
  });
  it("rejects a venue execution from an earlier eating decision",()=>{
    const staleExecution={...execution,decisionMinute:minute-1};
    const staleAgent={...agent,venueExecution:staleExecution};
    const staleState={...base,agents:[staleAgent]};
    const result=observeDiningMeal(staleState,staleExecution,
      {session:"stale",minute,position:[0,0],stationAvailable:true},null,undefined);
    expect(result.agents[0]?.foodInventory?.[0]?.quantity).toBe(2);
    expect(result.agents[0]?.diningMealProgress).toBeUndefined();
  });

  it("does not start generated-resident dining for authored social NPCs",()=>{
    const authored={...agent,identity:{...agent.identity,source:"social" as const}};
    const authoredState={...base,agents:[authored]};
    const result=observeDiningMeal(authoredState,execution,
      {session:"authored",minute,position:[0,0],stationAvailable:true},null,undefined);
    expect(result.agents[0]?.foodInventory?.[0]?.quantity).toBe(2);
    expect(result.agents[0]?.diningMealProgress).toBeUndefined();
  });

});
