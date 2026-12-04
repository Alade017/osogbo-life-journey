import {describe,it,expect} from "vitest";
import {mallGroceryLegs,fishGroceryLegs} from "@/game/npc-population-grocery-venues";
import {MALL_ENTRANCE,MALL_TILL_QUEUE} from "@/game/osun-mall-layout";
import {FISH_MARKET,fishMarketFixtures} from "@/game/fish-market-lot";
describe("grocery venue access",()=>{
  it("uses the authored supermarket checkout and return",()=>{
    const legs=mallGroceryLegs();expect(legs?.[1]?.target).toEqual(MALL_TILL_QUEUE[0]);expect(legs?.at(-1)?.target).toEqual(MALL_ENTRANCE);
  });
  it("requires actual fish counter and weighing routes with both door crossings",()=>{
    for(const counter of ["fresh","smoked"] as const){
      const legs=fishGroceryLegs(counter);expect(legs?.[2]?.target).toEqual(fishMarketFixtures.find(f=>f.id===counter)?.approach);
      expect(legs?.filter(l=>l.kind==="door").length).toBe(2);expect(legs?.at(-1)?.target).toEqual(FISH_MARKET.spawn);
    }
  });
});
