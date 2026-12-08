import { describe, expect, it } from "vitest";
import { NPC_POPULATION } from "@/game/npc-population";
import { populationFoodFacilities, selectPopulationFoodFacility } from "@/game/npc-population-food";
import { resolvePopulationDestination } from "@/game/npc-population-movement";
import { assignVenueNpcTask, venueNpcTask } from "@/game/npc-population-venue";
import { riversideHallNavigation } from "@/game/riverside-food-court";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";

const npc = NPC_POPULATION.find(
  (item) => item.source === "generated" && item.homeDistrictId === "riverside",
)!;
const decision = { activity: "eat", place: "home", reason: "schedule", startedAt: 0 } as const;

describe("population food facilities", () => {
  it("discovers real dining and food retail separately without assuming stock", () => {
    const facilities = populationFoodFacilities(() => true);
    expect(facilities.find((item) => item.id === "riverside-food-court")?.purposes).toContain(
      "dine",
    );
    expect(facilities.find((item) => item.id === "olaiya-buka")?.zoneId).toBe("zone-buka-stall");
    expect(facilities.find((item) => item.id === "olaiya-mini-mart")?.purposes).not.toContain(
      "dine",
    );
    expect(facilities.find((item) => item.id === "fuel-and-go")?.purposes).toContain(
      "ready-to-eat",
    );
    expect(facilities.find((item) => item.id === "osun-mall")?.purposes).toContain("groceries");
    expect(facilities.some((item) => item.id === "lantern-club")).toBe(false);
    expect(facilities.every((item) => item.requiresCatalogue)).toBe(true);
    expect(selectPopulationFoodFacility(npc, facilities, "ready-to-eat", () => false)).toBeNull();
  });

  it("prefers a local active dining facility and preserves local zone identities", () => {
    expect(resolvePopulationDestination(npc, decision, () => true)?.locationSlug).toBe(
      "riverside-food-court",
    );
    const facilities = populationFoodFacilities(() => false);
    expect(facilities.some((item) => item.id === "riverside-food-court")).toBe(false);
    expect(facilities.some((item) => item.id === "olaiya-buka")).toBe(true);
  });

  it("assigns a reachable dining table instead of a serving counter", () => {
    const design = getLocationVenueDesign("riverside-food-court", "Food court");
    const nav = riversideHallNavigation();
    const task = venueNpcTask(npc, decision, "food")!;
    const args = {
      npc,
      task,
      fixtures: design.fixtures,
      position: [nav.spawn[0], nav.spawn[2]] as const,
      occupiedTargets: [],
      reservedFixtureIds: new Set<string>(),
      approach: nav.approach,
    };
    const assignment = assignVenueNpcTask(args);
    expect(assignment).not.toBeNull();
    expect(design.fixtures.find((fixture) => fixture.id === assignment?.fixtureId)?.kind).toBe(
      "table",
    );
    expect(nav.canWalk(assignment!.target)).toBe(true);
    expect(
      assignVenueNpcTask({
        ...args,
        reservedFixtureIds: new Set(design.fixtures.map((fixture) => fixture.id)),
      }),
    ).toBeNull();
  });
});
