import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { populationForNeighborhood } from "@/game/npc-population";
import {
  populationNeighborhoodPresence,
  populationNeighborhoodHomeIntent,
  populationNeighborhoodOwnsActor,
  populationNeighborhoodVenueApproaches,
  confirmPopulationVenueApproach,
  populationNeighborhoodReturnRoute,
  populationNeighborhoodFuelMartApproaches,
  confirmPopulationFuelMartApproach,
  FUEL_MART_POPULATION_ZONE,
  populationNeighborhoodBukaApproaches,
  confirmPopulationBukaApproach,
} from "@/game/npc-population-neighborhood";
import { BUKA_POPULATION_DESTINATION, BUKA_POPULATION_ZONE } from "@/game/npc-population-buka";
import { FUEL_AND_GO_AREA, type NeighborhoodArea } from "@/game/neighborhood-model";
import type { PopulationRoadAccess } from "@/game/npc-population-road-access";
describe("neighborhood population planning", () => {
  it("preserves fallback crowd behavior and gates registered wandering by local street intent", () => {
    const runtime = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = runtime.agents[0]!;
    const district = agent.identity.homeDistrictId!;
    const street = {
      ...agent,
      effectiveDecision: {
        activity: "commute",
        place: "street",
        reason: "schedule",
        startedAt: 0,
      } as const,
    };
    const state = { ...runtime, agents: [street] };
    expect(populationNeighborhoodPresence(null, agent.identity.id, district)).toBe(true);
    expect(populationNeighborhoodPresence(state, "anonymous", district)).toBe(true);
    expect(populationNeighborhoodPresence(state, agent.identity.id, district)).toBe(true);
    expect(
      populationNeighborhoodPresence(
        { ...state, agents: [{ ...street, reaction: "safety" }] },
        agent.identity.id,
        district,
      ),
    ).toBe(false);
  });

  it("routes only residents with a local home decision to their assigned district scene", () => {
    const runtime = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = runtime.agents.find((item) => item.identity.source === "generated" && item.identity.homeDistrictId)!;
    const district = agent.identity.homeDistrictId!;
    const home = {
      ...agent,
      decision: { activity: "sleep", place: "home", reason: "schedule", startedAt: 0 } as const,
    };
    const state = { ...runtime, agents: [home] };
    expect(populationNeighborhoodHomeIntent(state, agent.identity.id, district)).toBe(true);
    expect(populationNeighborhoodHomeIntent(state, agent.identity.id, "another-district")).toBe(false);
    expect(populationNeighborhoodHomeIntent({
      ...state,
      agents: [{ ...home, neighborhoodPosition: { sceneSlug: "another-scene", x: 0, y: 0 } }],
    }, agent.identity.id, district)).toBe(false);
    expect(populationNeighborhoodHomeIntent({
      ...state,
      agents: [{ ...home, reaction: "safety" }],
    }, agent.identity.id, district)).toBe(false);
  });

  it("keeps unlocated residents idle unless their current decision is an outdoor street activity", () => {
    const runtime = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = runtime.agents[0]!;
    const district = agent.identity.homeDistrictId!;
    expect(populationNeighborhoodPresence(runtime, agent.identity.id, district)).toBe(false);
    const street = {
      ...agent,
      decision: {
        activity: "commute",
        place: "street",
        reason: "schedule",
        startedAt: 0,
      } as const,
    };
    expect(
      populationNeighborhoodPresence({ ...runtime, agents: [street] }, agent.identity.id, district),
    ).toBe(true);
  });
});


describe("local NPC venue approach movement", () => {
  const fixture = (districtId: string): PopulationRoadAccess => ({
    landmarkId: "local-workplace",
    locationSlug: districtId,
    districtId,
    roadCells: [[4, 5]],
    entranceVerified: false,
    neighborhoodApproachVerified: true,
    neighborhoodApproach: {
      approachPoint: { x: 400, y: 300 },
      approachCell: [5, 5],
      exteriorRoadCell: [4, 5],
      pedestrianRoute: [[4, 5], [5, 5]],
    },
  });

  it("assigns only same-district residents to the verified local approach", () => {
    const runtime = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const resident = runtime.agents.find(
      (agent) => agent.identity.source === "generated" && agent.identity.homeDistrictId,
    )!;
    const districtId = resident.identity.homeDistrictId!;
    const assigned = {
      ...resident,
      destination: {
        kind: "venue" as const,
        districtId,
        locationSlug: districtId,
        landmarkId: "local-workplace",
      },
      effectiveDecision: {
        activity: "work",
        place: "workplace",
        reason: "schedule",
        startedAt: 15,
      } as const,
    };
    const state = { ...runtime, agents: [assigned] };
    const approaches = populationNeighborhoodVenueApproaches(state, districtId, [fixture(districtId)]);
    expect(approaches).toHaveLength(1);
    expect(approaches[0]).toMatchObject({
      npcId: resident.identity.id,
      sceneSlug: districtId,
      landmarkId: "local-workplace",
      decisionMinute: 15,
      target: { x: 400, y: 300 },
      arrived: false,
    });
    expect(populationNeighborhoodVenueApproaches(state, "another-district", [fixture(districtId)])).toEqual([]);
    expect(populationNeighborhoodVenueApproaches(state, districtId, [{
      ...fixture(districtId),
      neighborhoodApproachVerified: false,
      neighborhoodApproach: null,
    }])).toEqual([]);
  });

  it("records arrival only at the exact current venue approach", () => {
    const runtime = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const resident = runtime.agents.find(
      (agent) => agent.identity.source === "generated" && agent.identity.homeDistrictId,
    )!;
    const districtId = resident.identity.homeDistrictId!;
    const assigned = {
      ...resident,
      destination: {
        kind: "venue" as const,
        districtId,
        locationSlug: districtId,
        landmarkId: "local-workplace",
      },
      effectiveDecision: {
        activity: "work",
        place: "workplace",
        reason: "schedule",
        startedAt: 15,
      } as const,
    };
    const state = { ...runtime, agents: [assigned] };
    const approach = populationNeighborhoodVenueApproaches(state, districtId, [fixture(districtId)])[0]!;
    expect(confirmPopulationVenueApproach(state, approach, { x: 401, y: 300 }, 0.35)).toBe(state);
    const arrived = confirmPopulationVenueApproach(state, approach, { x: 400.1, y: 300 }, 0.35);
    expect(arrived.agents[0]!.venueApproach).toMatchObject({
      sceneSlug: districtId,
      landmarkId: "local-workplace",
      decisionMinute: 15,
      status: "arrived",
    });
    expect(
      populationNeighborhoodVenueApproaches(arrived, districtId, [fixture(districtId)])[0]?.arrived,
    ).toBe(true);
    const stale = {
      ...state,
      agents: [{
        ...assigned,
        effectiveDecision: { ...assigned.effectiveDecision, startedAt: 16 },
      }],
    };
    expect(confirmPopulationVenueApproach(stale, approach, { x: 400, y: 300 }, 0.35)).toBe(stale);
  });

  it("does not treat an exterior approach as venue or interior ownership", () => {
    const runtime = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const resident = runtime.agents.find(
      (agent) => agent.identity.source === "generated" && agent.identity.homeDistrictId,
    )!;
    const districtId = resident.identity.homeDistrictId!;
    const assigned = {
      ...resident,
      destination: {
        kind: "venue" as const,
        districtId,
        locationSlug: districtId,
        landmarkId: "local-workplace",
      },
      effectiveDecision: {
        activity: "work",
        place: "workplace",
        reason: "schedule",
        startedAt: 15,
      } as const,
    };
    const state = { ...runtime, agents: [assigned] };
    const approach = populationNeighborhoodVenueApproaches(state, districtId, [fixture(districtId)])[0]!;
    const arrived = confirmPopulationVenueApproach(state, approach, { x: 400, y: 300 }, 0.35);
    expect(arrived.agents[0]!.location?.endpoint.destination).toEqual({
      kind: "district",
      districtId,
      locationSlug: null,
      landmarkId: null,
    });
    expect(arrived.agents[0]!.location?.endpoint.accessCell).toEqual([5, 5]);
    expect(arrived.agents[0]!.venueExecution).toBeUndefined();
  });
});



describe("hand-built Oke-Fia Fuel & Go approach", () => {
  it("routes only a current Fuel & Go intention to the authored forecourt entrance", () => {
    const runtime = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const resident = runtime.agents.find(
      (agent) => agent.identity.source === "generated" && agent.identity.homeDistrictId === "oke-fia",
    )!;
    const entrance = FUEL_AND_GO_AREA.paths?.find(
      (path) => path.id === FUEL_MART_POPULATION_ZONE.entrancePathId,
    )?.from;
    expect(entrance).toBeDefined();
    const assigned = {
      ...resident,
      reaction: "routine" as const,
      destination: {
        kind: "venue" as const,
        districtId: "oke-fia",
        locationSlug: "fuel-and-go",
        landmarkId: "fuel-and-go",
      },
      effectiveDecision: {
        activity: "shop",
        place: "market",
        reason: "need",
        startedAt: 480,
      } as const,
    };
    const unrelatedResident = runtime.agents.find(
      (agent) => agent.identity.source === "generated" &&
        agent.identity.homeDistrictId === "oke-fia" &&
        agent.identity.id !== resident.identity.id,
    )!;
    const state = { ...runtime, agents: [assigned, unrelatedResident] };
    expect(populationForNeighborhood("fuel-and-go")?.length).toBeGreaterThan(0);
    expect(populationNeighborhoodOwnsActor(state, resident.identity.id, "fuel-and-go")).toBe(true);
    expect(populationNeighborhoodOwnsActor(state, unrelatedResident.identity.id, "fuel-and-go")).toBe(false);
    const approaches = populationNeighborhoodFuelMartApproaches(state, "fuel-and-go");
    expect(approaches).toHaveLength(1);
    expect(approaches[0]).toMatchObject({
      npcId: resident.identity.id,
      sceneSlug: "fuel-and-go",
      landmarkId: "fuel-and-go",
      decisionMinute: 480,
      target: entrance,
      arrived: false,
    });
    expect(populationNeighborhoodFuelMartApproaches(state, "city-centre")).toEqual([]);
    const approach = approaches[0]!;
    expect(confirmPopulationFuelMartApproach(state, approach, {
      x: entrance!.x + 1,
      y: entrance!.y,
    }, 0.35)).toBe(state);
    const arrived = confirmPopulationFuelMartApproach(state, approach, entrance!, 0.35);
    expect(arrived.agents[0]!.venueApproach).toMatchObject({
      sceneSlug: "fuel-and-go",
      landmarkId: "fuel-and-go",
      decisionMinute: 480,
      status: "arrived",
    });
    expect(arrived.agents[0]!.location).toBeNull();
    const stale = {
      ...state,
      agents: [{
        ...assigned,
        effectiveDecision: { ...assigned.effectiveDecision, startedAt: 481 },
      }],
    };
    expect(confirmPopulationFuelMartApproach(stale, approach, entrance!, 0.35)).toBe(stale);
  });
});

describe("generated neighborhood return path", () => {
  it("uses authored market and home access objects when town areas have no path list", () => {
    const area = {
      slug: "fish-market",
      name: "Fish Market",
      objects: [
        { id: "market", name: "Market", kind: "market", walkIn: true, x: 120, y: 200 },
        { id: "home", name: "Homes", kind: "home", walkIn: true, x: 320, y: 300 },
      ],
      obstacles: [],
      roads: [],
      paths: [],
    } as unknown as NeighborhoodArea;
    expect(populationNeighborhoodReturnRoute(area, () => true)).toEqual({
      start: { x: 120, y: 200 },
      target: { x: 320, y: 300 },
    });
    expect(populationNeighborhoodReturnRoute(area, () => false)).toBeNull();
  });
});

describe("hand-built Olaiya Buka approach", () => {
  it("routes only an eligible Olaiya eater to the authored Buka zone access point", () => {
    const runtime = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const resident = runtime.agents.find(
      (agent) => agent.identity.source === "generated" && agent.identity.homeDistrictId === "olaiya",
    )!;
    const zone = NEIGHBORHOOD_INTERACTABLE_ZONES.find(
      (item) => item.id === BUKA_POPULATION_ZONE.zoneId && item.landmarkId === BUKA_POPULATION_ZONE.landmarkId,
    )!;
    const assigned = {
      ...resident,
      reaction: "routine" as const,
      destination: BUKA_POPULATION_DESTINATION,
      effectiveDecision: {
        activity: "eat",
        place: "home",
        reason: "hunger",
        startedAt: 480,
      } as const,
    };
    const state = { ...runtime, agents: [assigned] };
    const approaches = populationNeighborhoodBukaApproaches(state, "city-centre");
    expect(approaches).toHaveLength(1);
    expect(approaches[0]).toMatchObject({
      npcId: resident.identity.id,
      sceneSlug: "city-centre",
      landmarkId: "olaiya-buka",
      decisionMinute: 480,
      target: { x: zone.accessPoint.x, y: zone.accessPoint.y },
      arrived: false,
    });
    expect(populationNeighborhoodBukaApproaches(state, "oja-oba")).toEqual([]);
    const approach = approaches[0]!;
    expect(confirmPopulationBukaApproach(state, approach, {
      x: zone.accessPoint.x + 1,
      y: zone.accessPoint.y,
    }, 0.35)).toBe(state);
    const arrived = confirmPopulationBukaApproach(state, approach, {
      x: zone.accessPoint.x,
      y: zone.accessPoint.y,
    }, 0.35);
    expect(arrived.agents[0]!.venueApproach).toMatchObject({
      sceneSlug: "city-centre",
      landmarkId: "olaiya-buka",
      decisionMinute: 480,
      status: "arrived",
    });
    expect(arrived.agents[0]!.location).toBeNull();

    const completedReturn = {
      ...state,
      agents: [{
        ...assigned,
        neighborhoodReturn: {
          sceneSlug: "city-centre",
          status: "arrived" as const,
          position: { x: zone.accessPoint.x, y: zone.accessPoint.y },
        },
      }],
    };
    const retry = populationNeighborhoodBukaApproaches(completedReturn, "city-centre")[0]!;
    const reconfirmed = confirmPopulationBukaApproach(
      completedReturn,
      retry,
      { x: zone.accessPoint.x, y: zone.accessPoint.y },
      0.35,
    );
    expect(reconfirmed.agents[0]!.neighborhoodReturn).toBeUndefined();
  });
});
