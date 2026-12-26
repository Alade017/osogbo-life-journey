import {describe,it,expect} from "vitest";
import {sameVenueExecution,type PopulationVenueExecution} from "@/game/npc-population-scene";
const execution:PopulationVenueExecution={scene:{kind:"venue",districtId:"test",locationSlug:"test",landmarkId:"test"},
 activity:"eat",decisionMinute:480,startedAt:null,assignment:{npcId:"npc",fixtureId:"table",task:{label:"Dining",motion:"Idle",fixtureKinds:["table"]},route:[[0,0]],target:[0,0]}};
describe("venue execution identity",()=>{
 it("preserves identity through confirmed arrival",()=>expect(sameVenueExecution(execution,{...execution,startedAt:481})).toBe(true));
 it("rejects callbacks from a previous decision or distinct scene",()=>{
  expect(sameVenueExecution(execution,{...execution,decisionMinute:490})).toBe(false);
  expect(sameVenueExecution(execution,{...execution,scene:{...execution.scene,landmarkId:"other"}})).toBe(false);
  expect(sameVenueExecution(execution,{...execution,assignment:{...execution.assignment,target:[1,0]}})).toBe(false);
 });
});
