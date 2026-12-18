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
  confirmPopulationNeighborhoodPosition,
  populationNeighborhoodOwnsActor,
  populationNeighborhoodPresence,
} from "@/game/npc-population-neighborhood";
describe("initial market population placement", () => {
  it("waits for a clear entry, fills distinct authored fixtures, and records actual station arrival", () => {
    const portal = createOjaObaPopulationPortal()!;
    const state = createPopulationRuntime("player", { ...INITIAL_GAME_TIME, hour: 10 });
    const args = {
      portal,
      kind: "ojaObaMarket" as const,
      fixtures: ojaObaPopulationFixtures,
      navigation: ojaObaPopulationNavigation,
      isActive: (slug: string) => slug === portal.interior.locationSlug,
      occupied: [],
      entryOccupied: [],
      reservedFixtureIds: new Set<string>(),
    };
    expect(initializePopulationVenue(state, { ...args, entryOccupied: [portal.entry] })).toBe(state);
    const placed = initializePopulationVenue(state, args);
    const agent = placed.agents.find((item) => item.venueExecution);
    expect(agent).toBeDefined();
    expect(
      populationNeighborhoodOwnsActor(placed, agent!.identity.id, portal.interior.districtId),
    ).toBe(false);
    const execution = agent!.venueExecution!;
    const secondPlacement = initializePopulationVenue(placed, {
      ...args,
      occupied: [agent!.venuePosition!, execution.assignment.target],
      reservedFixtureIds: new Set([execution.assignment.fixtureId]),
    });
    const venueOwners = secondPlacement.agents.filter((item) =>
      item.location && item.location.endpoint.destination.locationSlug === portal.interior.locationSlug,
    );
    expect(venueOwners).toHaveLength(2);
    expect(new Set(venueOwners.map((item) => item.venueExecution?.assignment.fixtureId)).size).toBe(2);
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
    expect(populationNeighborhoodPresence(state, agent.identity.id, homeDistrict)).toBe(false);
    expect(populationNeighborhoodPresence(state, agent.identity.id, otherDistrict)).toBe(false);
  });
});


describe("confirmed neighborhood positions", () => {
  it("stores a valid actor-reported position in its own district coordinate space", () => {
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = state.agents.find((item) => item.identity.source === "generated")!;
    const sceneSlug = agent.identity.homeDistrictId!;
    const bounds = { left: 0, top: 0, width: 100, height: 80 };
    const next = confirmPopulationNeighborhoodPosition(
      state,
      agent.identity.id,
      sceneSlug,
      { x: 32.5, y: 41.25 },
      bounds,
    );
    expect(next).not.toBe(state);
    expect(
      next.agents.find((item) => item.identity.id === agent.identity.id)?.neighborhoodPosition,
    ).toEqual({ sceneSlug, x: 32.5, y: 41.25 });
  });

  it("rejects unknown residents, another district, invalid coordinates and out-of-bounds positions", () => {
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = state.agents.find((item) => item.identity.source === "generated")!;
    const sceneSlug = agent.identity.homeDistrictId!;
    const bounds = { left: 0, top: 0, width: 100, height: 80 };
    expect(
      confirmPopulationNeighborhoodPosition(state, "missing-npc", sceneSlug, { x: 2, y: 2 }, bounds),
    ).toBe(state);
    expect(
      confirmPopulationNeighborhoodPosition(
        state,
        agent.identity.id,
        "not-the-home-district",
        { x: 2, y: 2 },
        bounds,
      ),
    ).toBe(state);
    expect(
      confirmPopulationNeighborhoodPosition(
        state,
        agent.identity.id,
        sceneSlug,
        { x: Number.NaN, y: 2 },
        bounds,
      ),
    ).toBe(state);
    expect(
      confirmPopulationNeighborhoodPosition(
        state,
        agent.identity.id,
        sceneSlug,
        { x: 101, y: 2 },
        bounds,
      ),
    ).toBe(state);
  });

  it("assigns a resident with a confirmed local position only to that exact scene", () => {
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = state.agents.find((item) => item.identity.source === "generated")!;
    const homeScene = agent.identity.homeDistrictId!;
    const otherScene = homeScene === "ogo-oluwa" ? "isale-aro" : "ogo-oluwa";
    const saved = confirmPopulationNeighborhoodPosition(
      state,
      agent.identity.id,
      homeScene,
      { x: 12, y: 18 },
      { left: 0, top: 0, width: 100, height: 80 },
    );
    expect(populationNeighborhoodOwnsActor(saved, agent.identity.id, homeScene)).toBe(true);
    expect(populationNeighborhoodOwnsActor(saved, agent.identity.id, otherScene)).toBe(false);
    expect(populationNeighborhoodPresence(saved, agent.identity.id, otherScene)).toBe(false);
  });

  it("does not overwrite a position confirmed for a different scene", () => {
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = state.agents.find((item) => item.identity.source === "generated")!;
    const homeScene = agent.identity.homeDistrictId!;
    const otherScene = homeScene === "ogo-oluwa" ? "isale-aro" : "ogo-oluwa";
    const bounds = { left: 0, top: 0, width: 100, height: 80 };
    const saved = confirmPopulationNeighborhoodPosition(
      state, agent.identity.id, homeScene, { x: 12, y: 18 }, bounds,
    );
    expect(
      confirmPopulationNeighborhoodPosition(
        saved,
        agent.identity.id,
        otherScene,
        { x: 40, y: 50 },
        bounds,
      ),
    ).toBe(saved);
  });
});
