import { describe, expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import {
  auditOjaObaPopulationAccess,
  confirmPopulationOjaObaApproach,
  createOjaObaPopulationPortal,
  ojaObaPopulationFixtures,
  ojaObaPopulationNavigation,
  populationNeighborhoodOjaObaApproaches,
} from "@/game/npc-population-oja-oba";
import { OJA_OBA_MARKET } from "@/game/oja-oba-market";
import { OJA_OBA_AREA } from "@/game/neighborhood-model";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { initializePopulationVenue } from "@/game/npc-population-placement";
import { applyPopulationPortalCommand } from "@/game/npc-population-transition";
import { hasVerifiedPopulationExteriorApproach } from "@/game/npc-population-portal";
import { confirmPopulationNeighborhoodReturn } from "@/game/npc-population-neighborhood";
describe("Oja-Oba population access audit", () => {
  it("keeps the road-grid and hand-built scene routes distinct while verifying the authored local connector", () => {
    const audit = auditOjaObaPopulationAccess();
    const portal = createOjaObaPopulationPortal();
    expect(audit).not.toBeNull();
    expect(audit!.roadRoute.every(([x, z]) => town.grid.rows[z]?.[x] === "r")).toBe(true);
    expect(audit!.continuousEntranceVerified).toBe(false);
    expect(audit!.reachableStalls.length).toBeGreaterThan(0);
    expect(audit!.neighborhoodPath.pathId).toBe("stalls-approach");
    expect(audit!.neighborhoodApproach).toEqual(
      OJA_OBA_AREA.paths?.find((path) => path.id === "stalls-approach")?.to,
    );
    expect(portal).not.toBeNull();
    expect(hasVerifiedPopulationExteriorApproach(portal!)).toBe(true);
    expect(portal!.exteriorApproach?.localConnector?.sceneSlug).toBe("oja-oba");
    expect(portal!.entry).toEqual(OJA_OBA_MARKET.spawn);
  });
  it("uses authored compound stalls and validates approach paths", () => {
    expect(ojaObaPopulationFixtures).toHaveLength(12);
    expect(ojaObaPopulationNavigation.canWalk(OJA_OBA_MARKET.spawn)).toBe(true);
    expect(
      ojaObaPopulationNavigation.approach(OJA_OBA_MARKET.spawn, ojaObaPopulationFixtures[0]!),
    ).not.toBeNull();
  });
  it("confirms a generated resident at the authored neighborhood approach before granting the district endpoint", () => {
    const runtime = createPopulationRuntime("player", { ...INITIAL_GAME_TIME, hour: 8, minute: 0 });
    const resident = runtime.agents.find(
      (agent) => agent.identity.source === "generated" &&
        agent.identity.homeDistrictId === "oja-oba",
    )!;
    const assigned = {
      ...resident,
      reaction: "routine" as const,
      destination: {
        kind: "venue" as const,
        districtId: "oja-oba",
        locationSlug: "oja-oba",
        landmarkId: "oja-oba-market",
      },
      effectiveDecision: {
        activity: "shop",
        place: "market",
        reason: "need",
        startedAt: 480,
      } as const,
    };
    const state = { ...runtime, agents: [assigned] };
    const approaches = populationNeighborhoodOjaObaApproaches(state, "oja-oba");
    const portal = createOjaObaPopulationPortal()!;
    const target = portal.exteriorApproach!.approachPoint;
    expect(approaches).toHaveLength(1);
    expect(approaches[0]!.target).toEqual(target);
    expect(confirmPopulationOjaObaApproach(state, approaches[0]!, {
      x: target.x + 1,
      y: target.y,
    }, 0.35)).toBe(state);
    const arrived = confirmPopulationOjaObaApproach(state, approaches[0]!, target, 0.35);
    expect(arrived.agents[0]!.venueApproach).toMatchObject({
      sceneSlug: "oja-oba",
      landmarkId: "oja-oba-market",
      decisionMinute: 480,
      status: "arrived",
      position: target,
    });
    expect(arrived.agents[0]!.location).toEqual({
      endpoint: portal.exterior,
      journey: null,
    });
    const placed = initializePopulationVenue(arrived, {
      portal,
      kind: "ojaObaMarket",
      fixtures: ojaObaPopulationFixtures,
      navigation: ojaObaPopulationNavigation,
      isActive: (slug) => slug === "oja-oba",
      environment: {
        weather: "sunny",
        events: [],
        closedLocationSlugs: new Set<string>(),
        unsafeDistrictIds: new Set<string>(),
      },
      occupied: [],
      entryOccupied: [],
      reservedFixtureIds: new Set<string>(),
    });
    expect(placed.agents[0]!.location?.endpoint.destination).toEqual(portal.interior);
    expect(placed.agents[0]!.venuePosition).toEqual(portal.entry);
    expect(placed.agents[0]!.venueExecution).toBeDefined();
    const exited = applyPopulationPortalCommand(placed, {
      kind: "exit",
      npcId: resident.identity.id,
      portal,
      position: portal.exit,
    });
    expect(exited.agents[0]!.location?.endpoint.destination).toEqual(portal.exterior.destination);
    expect(exited.agents[0]!.neighborhoodReturn).toMatchObject({
      sceneSlug: "oja-oba",
      status: "walking",
      position: target,
    });
    const returned = confirmPopulationNeighborhoodReturn(
      exited,
      resident.identity.id,
      "oja-oba",
      target,
      target,
      0.35,
    );
    const revisit = populationNeighborhoodOjaObaApproaches(returned, "oja-oba");
    expect(revisit).toHaveLength(1);
    const reapproached = confirmPopulationOjaObaApproach(returned, revisit[0]!, target, 0.35);
    expect(reapproached.agents[0]!.neighborhoodReturn).toBeUndefined();
    const stale = {
      ...state,
      agents: [{
        ...assigned,
        effectiveDecision: { ...assigned.effectiveDecision, startedAt: 481 },
      }],
    };
    expect(confirmPopulationOjaObaApproach(stale, approaches[0]!, target, 0.35)).toBe(stale);
  });

});
