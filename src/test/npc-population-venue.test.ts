import { describe, expect, it } from "vitest";
import { NPC_POPULATION } from "@/game/npc-population";
import { assignVenueNpcTask, populationVenueExecutionSupported, venueNpcTask, venueNpcTaskMotion } from "@/game/npc-population-venue";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { marketNavigation } from "@/game/market-navigation";

const npc = NPC_POPULATION.find((npc) => npc.source === "generated" && npc.category === "worker")!;
const decision = {
  activity: "work",
  place: "workplace",
  reason: "schedule",
  startedAt: 0,
} as const;
describe("NPC venue tasks", () => {
  it("selects tasks compatible with the scene and preserves authored characters", () => {
    expect(venueNpcTask(npc, decision, "bank")?.motion).toBe("Work");
    expect(venueNpcTask(npc, decision, "clinic")).toBeNull();
    expect(venueNpcTask(NPC_POPULATION[0]!, decision, "bank")).toBeNull();
  });
  it("reports only scene types with mounted NPC venue actors as executable", () => {
    for (const scene of ["market", "workplace", "ojaObaMarket", "food", "retail"] as const) {
      expect(populationVenueExecutionSupported(scene)).toBe(true);
    }
    for (const scene of ["bank", "civic", "postOffice", "transport", "campus", "clinic", "specialistHospital", "freedomPark"] as const) {
      expect(populationVenueExecutionSupported(scene)).toBe(false);
    }
  });

  it("uses real market fixtures and rejects reserved or unreachable stations", () => {
    const fixtures = getLocationVenueDesign("oja-oba", "Market").fixtures;
    const task = venueNpcTask(npc, decision, "ojaObaMarket")!;
    const nav = marketNavigation(fixtures);
    const args = {
      npc,
      task,
      fixtures,
      position: [0, 3] as const,
      reservedFixtureIds: new Set<string>(),
      occupiedTargets: [],
      approach: nav.approach,
    };
    const assignment = assignVenueNpcTask(args);
    expect(assignment).not.toBeNull();
    expect(nav.canWalk(assignment!.target)).toBe(true);
    expect(venueNpcTaskMotion(assignment!, assignment!.target, true)).toBe("Walk");
    expect(venueNpcTaskMotion(assignment!, assignment!.target, false)).toBe("Work");
    expect(
      assignVenueNpcTask({ ...args, reservedFixtureIds: new Set(fixtures.map((f) => f.id)) }),
    ).toBeNull();
    expect(assignVenueNpcTask({ ...args, approach: () => null })).toBeNull();
  });
});
