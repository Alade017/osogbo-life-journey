import { describe, expect, it } from "vitest";
import { advanceGameTime, INITIAL_GAME_TIME } from "@/lib/game-time";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { createOjaObaPopulationPortal, ojaObaPopulationFixtures, ojaObaPopulationNavigation } from "@/game/npc-population-oja-oba";
import { initializePopulationVenue, recordPopulationVenueArrival } from "@/game/npc-population-placement";
import { observePopulationVenueActivity } from "@/game/npc-population-scene";

describe("observed occupational execution", () => {
  it("counts consecutive samples, rejects clock gaps and never changes funds", () => {
    const authoredPortal = createOjaObaPopulationPortal()!;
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
    const base = createPopulationRuntime("player", {...INITIAL_GAME_TIME, hour:10});
    const resident = base.agents.find(item => item.identity.source === "generated")!;
    const agent = {
      ...resident,
      identity: { ...resident.identity, homeDistrictId: portal.interior.districtId },
      destination: portal.interior,
      effectiveDecision: {
        activity: "shop" as const,
        place: "market" as const,
        reason: "schedule" as const,
        startedAt: 600,
      },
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
    };
    const state = {
      ...base,
      agents: base.agents.map(item => item.identity.id === resident.identity.id ? agent : item),
    };
    const placed = initializePopulationVenue(state, {
      portal, kind:"ojaObaMarket", fixtures:ojaObaPopulationFixtures,
      navigation:ojaObaPopulationNavigation, isActive:slug=>slug===portal.interior.locationSlug,
      environment: {
        weather: "sunny" as const,
        events: [],
        closedLocationSlugs: new Set<string>(),
        unsafeDistrictIds: new Set<string>(),
      },
      occupied:[], reservedFixtureIds:new Set<string>(),
    });
    const agent = placed.agents.find(item=>item.venueExecution)!;
    const execution = agent.venueExecution!;
    const position = execution.assignment.target;
    const arrived = recordPopulationVenueArrival(placed,execution,position,true);
    const observe = (state: typeof arrived, session="scene", available=true) =>
      observePopulationVenueActivity(state, execution, {
        session, minute:(state.time.day-1)*1440+state.time.hour*60+state.time.minute,
        position, stationAvailable:available,
      });
    const first = observe(arrived);
    const read = (state: typeof arrived) => state.agents.find(item=>item.identity.id===agent.identity.id)!;
    expect(read(first).venueExecution?.progress?.verifiedMinutes).toBe(0);
    expect(observe(first)).toBe(first);
    const next = observe({...first,time:advanceGameTime(first.time,1)});
    expect(read(next).venueExecution?.progress?.verifiedMinutes).toBe(1);
    const gap = observe({...next,time:advanceGameTime(next.time,5)});
    expect(read(gap).venueExecution?.progress?.verifiedMinutes).toBe(0);
    const interrupted = observe({...next,time:advanceGameTime(next.time,1)},"scene",false);
    expect(read(interrupted).venueExecution?.progress?.verifiedMinutes).toBe(0);
    expect(read(gap).budget).toBe(agent.budget);
    expect(read(gap).lastVenueCompletion).toBeUndefined();
    const deadline = read(first).venueExecution!.progress!.deadlineMinute;
    let state = first;
    for (let tick=first.time.hour*60+first.time.minute;tick<deadline;tick++) {
      state=observe({...state,time:advanceGameTime(state.time,1)});
    }
    expect(read(state).lastVenueCompletion?.completedMinute).toBe(deadline);
    expect(read(state).budget).toBe(agent.budget);
    expect(observe(state)).toBe(state);
  });
});
