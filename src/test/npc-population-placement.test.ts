import { describe, expect, it } from "vitest";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import {
  createOjaObaPopulationPortal,
  ojaObaPopulationFixtures,
  ojaObaPopulationNavigation,
} from "@/game/npc-population-oja-oba";
import {
  initializePopulationVenue,
  recordPopulationVenueArrival,
} from "@/game/npc-population-placement";
import {
  populationNeighborhoodOwnsActor,
  populationNeighborhoodPresence,
} from "@/game/npc-population-neighborhood";
describe("initial market population placement", () => {
  it("waits for a clear entry, selects one scheduled local identity, and records actual station arrival", () => {
    const portal = createOjaObaPopulationPortal()!;
    const state = createPopulationRuntime("player", { ...INITIAL_GAME_TIME, hour: 10 });
    const args = {
      portal,
      kind: "ojaObaMarket" as const,
      fixtures: ojaObaPopulationFixtures,
      navigation: ojaObaPopulationNavigation,
      isActive: (slug: string) => slug === portal.interior.locationSlug,
      occupied: [],
      reservedFixtureIds: new Set<string>(),
    };
    expect(initializePopulationVenue(state, { ...args, occupied: [portal.entry] })).toBe(state);
    const placed = initializePopulationVenue(state, args);
    const agent = placed.agents.find((item) => item.venueExecution);
    expect(agent).toBeDefined();
    expect(placed.agents.filter((item) => item.location)).toHaveLength(1);
    expect(
      populationNeighborhoodOwnsActor(placed, agent!.identity.id, portal.interior.districtId),
    ).toBe(false);
    expect(initializePopulationVenue(placed, args)).toBe(placed);
    const execution = agent!.venueExecution!;
    expect(recordPopulationVenueArrival(placed, execution, portal.entry, true)).toBe(placed);
    const arrived = recordPopulationVenueArrival(
      placed,
      execution,
      execution.assignment.target,
      true,
    );
    expect(
      arrived.agents.find((item) => item.identity.id === agent!.identity.id)?.venueExecution
        ?.startedAt,
    ).not.toBeNull();
  });
  it("keeps an unlocated generated resident owned by its authored home district only", () => {
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = state.agents.find((item) => item.identity.source === "generated")!;
    const homeDistrict = agent.identity.homeDistrictId!;
    const otherDistrict = homeDistrict === "ogo-oluwa" ? "isale-aro" : "ogo-oluwa";
    expect(populationNeighborhoodOwnsActor(state, agent.identity.id, homeDistrict)).toBe(true);
    expect(populationNeighborhoodOwnsActor(state, agent.identity.id, otherDistrict)).toBe(false);
    expect(populationNeighborhoodPresence(state, agent.identity.id, homeDistrict)).toBe(true);
    expect(populationNeighborhoodPresence(state, agent.identity.id, otherDistrict)).toBe(false);
  });
});
