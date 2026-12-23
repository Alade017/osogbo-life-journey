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
  it("requires a confirmed exterior approach before entering a venue", () => {
    const authoredPortal = createOjaObaPopulationPortal()!;
    const state = createPopulationRuntime("player", { ...INITIAL_GAME_TIME, hour: 10 });
    const unverifiedArgs = {
      portal: authoredPortal,
      kind: "ojaObaMarket" as const,
      fixtures: ojaObaPopulationFixtures,
      navigation: ojaObaPopulationNavigation,
      isActive: (slug: string) => slug === authoredPortal.interior.locationSlug,
      environment: {
        weather: "sunny" as const,
        events: [],
        closedLocationSlugs: new Set<string>(),
        unsafeDistrictIds: new Set<string>(),
      },
      occupied: [],
      entryOccupied: [],
      reservedFixtureIds: new Set<string>(),
    };
    // A registered portal alone is insufficient: no NPC may be placed until
    // the matching generated resident has reached its authored neighborhood approach.
    expect(initializePopulationVenue(state, unverifiedArgs)).toBe(state);

    const approachCell = authoredPortal.exterior.accessCell;
    const exteriorRoadCell = [approachCell[0] - 1, approachCell[1]] as const;
    const portal = {
      ...authoredPortal,
      exteriorApproach: {
        approachPoint: { x: 400, y: 300 },
        approachCell,
        exteriorRoadCell,
        pedestrianRoute: [exteriorRoadCell, approachCell],
      },
    };
    const residents = state.agents
      .filter((item) => item.identity.source === "generated")
      .slice(0, 2);
    const eligible = residents.map((agent) => ({
      ...agent,
      identity: { ...agent.identity, homeDistrictId: portal.interior.districtId },
      destination: portal.interior,
      effectiveDecision: {
        activity: "shop",
        place: "market",
        reason: "schedule",
        startedAt: 600,
      } as const,
      location: {
        endpoint: {
          destination: portal.exterior.destination,
          accessCell: portal.exterior.accessCell,
        },
        journey: null,
      },
      venueApproach: {
        sceneSlug: portal.interior.locationSlug!,
        landmarkId: portal.interior.landmarkId!,
        decisionMinute: 600,
        status: "arrived" as const,
        position: { x: 400, y: 300 },
      },
    }));
    const ready = {
      ...state,
      agents: state.agents.map((agent) =>
        eligible.find((candidate) => candidate.identity.id === agent.identity.id) ?? agent,
      ),
    };
    const args = { ...unverifiedArgs, portal };
    expect(initializePopulationVenue(ready, { ...args, entryOccupied: [portal.entry] })).toBe(ready);
    expect(initializePopulationVenue(ready, {
      ...args,
      environment: {
        ...args.environment,
        closedLocationSlugs: new Set([portal.interior.locationSlug!]),
      },
    })).toBe(ready);
    expect(initializePopulationVenue(ready, {
      ...args,
      environment: {
        ...args.environment,
        unsafeDistrictIds: new Set([portal.interior.districtId]),
      },
    })).toBe(ready);
    const placed = initializePopulationVenue(ready, args);
    const first = placed.agents.find((item) => item.venueExecution);
    expect(first).toBeDefined();
    expect(populationNeighborhoodOwnsActor(placed, first!.identity.id, portal.interior.districtId)).toBe(false);

    const execution = first!.venueExecution!;
    const secondPlacement = initializePopulationVenue(placed, {
      ...args,
      occupied: [first!.venuePosition!, execution.assignment.target],
      reservedFixtureIds: new Set([execution.assignment.fixtureId]),
    });
    const venueOwners = secondPlacement.agents.filter((item) =>
      item.location && item.location.endpoint.destination.locationSlug === portal.interior.locationSlug,
    );
    expect(venueOwners).toHaveLength(2);
    expect(new Set(venueOwners.map((item) => item.venueExecution?.assignment.fixtureId)).size).toBe(2);
    expect(recordPopulationVenueArrival(placed, execution, portal.entry, true)).toBe(placed);
    const arrived = recordPopulationVenueArrival(placed, execution, execution.assignment.target, true);
    expect(
      arrived.agents.find((item) => item.identity.id === first!.identity.id)?.venueExecution?.startedAt,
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
