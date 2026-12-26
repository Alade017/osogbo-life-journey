import {describe,it,expect} from "vitest";
import {createPopulationRuntime} from "@/game/npc-population-runtime";
import {INITIAL_GAME_TIME} from "@/lib/game-time";
import {renewIncompleteRecovery} from "@/game/npc-population-recovery-retry";
const npc=createPopulationRuntime("player",INITIAL_GAME_TIME).agents[0]!;
const id=npc.identity.id;
const decision={activity:"eat",place:"home",reason:"hunger",startedAt:480} as const;
const agent={...npc,effectiveDecision:decision,needs:{...npc.needs,hunger:45},
  completedMealIds:[JSON.stringify([id,"meal",480])],lastMealCompletionMinute:485};
describe("partial recovery retry",()=>{
  it("renews incomplete hunger recovery only after a completed meal and later minute",()=>{
    expect(renewIncompleteRecovery(agent,decision,agent.needs,486)).toEqual({...decision,startedAt:486});
    expect(renewIncompleteRecovery(agent,decision,agent.needs,485)).toBe(decision);
    expect(renewIncompleteRecovery({...agent,completedMealIds:[]},decision,agent.needs,486)).toBe(decision);
    expect(renewIncompleteRecovery(agent,decision,{...agent.needs,hunger:80},486)).toBe(decision);
  });
  it("does not renew scheduled meals or interrupted decisions",()=>{
    const scheduled={...decision,reason:"schedule"} as const;
    expect(renewIncompleteRecovery({...agent,effectiveDecision:scheduled},scheduled,agent.needs,486)).toBe(scheduled);
    expect(renewIncompleteRecovery({...agent,effectiveDecision:undefined},decision,agent.needs,486)).toBe(decision);
  });
  it("renews partial verified toilet recovery without clearing receipts",()=>{
    const toilet={activity:"toilet",place:"restroom",reason:"bladder",startedAt:480} as const;
    const patient={...npc,effectiveDecision:toilet,needs:{...npc.needs,bladder:75},
      completedSanitationIds:[JSON.stringify([id,"sanitation","toilet",480])],lastSanitationCompletionMinute:485};
    expect(renewIncompleteRecovery(patient,toilet,patient.needs,486).startedAt).toBe(486);
  });
});
