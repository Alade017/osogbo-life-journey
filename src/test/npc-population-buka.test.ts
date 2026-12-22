import { describe, expect, it } from "vitest";
import { createPopulationRuntime, type PopulationRuntime } from "@/game/npc-population-runtime";
import { advanceGameTime, INITIAL_GAME_TIME } from "@/lib/game-time";
import { runtimeConsumeNpcMeal, type PopulationMealCompletion } from "@/game/npc-population-consumption";
import { bukaDoors, bukaSpawn, routeInBuka } from "@/game/buka-compound";
import {
  planPopulationVenueExecution,
  confirmPopulationVenueArrival,
  type PopulationVenueExecution,
} from "@/game/npc-population-scene";
import { bukaDiningFixtures } from "@/game/npc-population-food-local-access";
import { sameExecutionIntent } from "@/game/npc-population-interruption";
import { populationNeighborhoodOwnsActor, populationNeighborhoodPresence } from "@/game/npc-population-neighborhood";
import { NEIGHBORHOOD_INTERACTABLE_ZONES } from "@/game/neighborhood-interactions";
import {
  BUKA_POPULATION_DESTINATION,
  BUKA_POPULATION_ZONE,
  confirmBukaPopulationDoorCrossing,
  confirmBukaPopulationPosition,
  finishBukaPopulationVisit,
  startBukaPopulationVisit,
} from "@/game/npc-population-buka";

function eligibleRuntime() {
  const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
  const agent = state.agents.find(
    (item) => item.identity.source === "generated" && item.identity.homeDistrictId === "olaiya",
  );
  if (!agent) throw new Error("Expected a generated Olaiya resident.");
  const zone = NEIGHBORHOOD_INTERACTABLE_ZONES.find((item) => item.id === BUKA_POPULATION_ZONE.zoneId)!;
  return {
    state: {
      ...state,
      agents: state.agents.map((item) =>
        item === agent
          ? {
              ...item,
              reaction: "routine" as const,
              destination: BUKA_POPULATION_DESTINATION,
              effectiveDecision: {
                activity: "eat" as const,
                place: "home" as const,
                reason: "hunger" as const,
                startedAt: 480,
              },
              venueApproach: {
                sceneSlug: "city-centre",
                landmarkId: "olaiya-buka",
                decisionMinute: 480,
                status: "arrived" as const,
                position: { x: zone.accessPoint.x, y: zone.accessPoint.y },
              },
              neighborhoodPosition: {
                sceneSlug: "city-centre",
                x: zone.accessPoint.x,
                y: zone.accessPoint.y,
              },
            }
          : item,
      ),
    },
    npcId: agent.identity.id,
  };
}

describe("Buka local-zone ownership", () => {
  it("starts only an eligible generated Olaiya resident in the authored forecourt", () => {
    const { state, npcId } = eligibleRuntime();
    const withoutApproach = {
      ...state,
      agents: state.agents.map((item) =>
        item.identity.id === npcId ? { ...item, venueApproach: undefined } : item,
      ),
    };
    expect(startBukaPopulationVisit(withoutApproach, npcId)).toBe(withoutApproach);
    const wrongApproach = {
      ...state,
      agents: state.agents.map((item) =>
        item.identity.id === npcId && item.venueApproach
          ? { ...item, venueApproach: { ...item.venueApproach, position: { x: item.venueApproach.position.x + 1, y: item.venueApproach.position.y } } }
          : item,
      ),
    };
    expect(startBukaPopulationVisit(wrongApproach, npcId)).toBe(wrongApproach);
    const started = startBukaPopulationVisit(state, npcId);
    const visit = started.agents.find((item) => item.identity.id === npcId)?.bukaVisit;
    expect(visit).toEqual({
      area: "forecourt",
      position: bukaSpawn,
      decisionMinute: 480,
    });
    expect(BUKA_POPULATION_ZONE).toEqual({
      landmarkId: "olaiya-buka",
      sceneId: "olaiya-buka",
      districtId: "olaiya",
    });
    expect(startBukaPopulationVisit(started, npcId)).toBe(started);
    expect(routeInBuka("forecourt", bukaSpawn, bukaDoors.entrance.fromPoint)).not.toBeNull();
    expect(populationNeighborhoodOwnsActor(started, npcId, "city-centre")).toBe(false);
    expect(populationNeighborhoodPresence(started, npcId, "city-centre")).toBe(false);
  });

  it("stages multiple Olaiya residents at distinct clear points up to dining-fixture capacity", () => {
    const base = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const residents = base.agents.filter(
      (item) => item.identity.source === "generated" && item.identity.homeDistrictId === "olaiya",
    );
    expect(residents.length).toBeGreaterThanOrEqual(4);
    const eligibleIds = residents.slice(0, 4).map((item) => item.identity.id);
    let state: PopulationRuntime = {
      ...base,
      agents: base.agents.map((item) =>
        eligibleIds.includes(item.identity.id)
          ? {
              ...item,
              reaction: "routine" as const,
              destination: BUKA_POPULATION_DESTINATION,
              effectiveDecision: {
                activity: "eat" as const,
                place: "home" as const,
                reason: "hunger" as const,
                startedAt: 480,
              },
            }
          : item,
      ),
    };

    for (const npcId of eligibleIds.slice(0, 3)) {
      state = startBukaPopulationVisit(state, npcId);
    }

    const visits = state.agents.flatMap((item) =>
      item.bukaVisit ? [{ id: item.identity.id, position: item.bukaVisit.position }] : [],
    );
    expect(visits).toHaveLength(bukaDiningFixtures("hall").length);
    expect(new Set(visits.map((item) => item.position.join(","))).size).toBe(visits.length);
    for (let i = 0; i < visits.length; i++) {
      for (let j = i + 1; j < visits.length; j++) {
        const first = visits[i]!;
        const second = visits[j]!;
        expect(
          Math.hypot(
            first.position[0] - second.position[0],
            first.position[1] - second.position[1],
          ),
        ).toBeGreaterThanOrEqual(0.8);
      }
    }

    let hallState = state;
    const executions: PopulationVenueExecution[] = [];
    for (const npcId of eligibleIds.slice(0, 2)) {
      const atDoor = confirmBukaPopulationPosition(
        hallState,
        npcId,
        "forecourt",
        bukaDoors.entrance.fromPoint,
      );
      hallState = confirmBukaPopulationDoorCrossing(
        atDoor,
        npcId,
        "entrance",
        bukaDoors.entrance.fromPoint,
      );
      const resident = hallState.agents.find((item) => item.identity.id === npcId)!;
      const execution = planPopulationVenueExecution({
        agent: resident,
        scene: BUKA_POPULATION_DESTINATION,
        sceneKind: "food",
        fixtures: bukaDiningFixtures("hall"),
        position: bukaDoors.entrance.toPoint,
        reservedFixtureIds: new Set(executions.map((item) => item.assignment.fixtureId)),
        occupiedTargets: executions.map((item) => item.assignment.target),
        approach: (from, fixture) =>
          routeInBuka("hall", from, [fixture.position[0], fixture.position[1]]),
      });
      if (!execution) throw new Error("Expected an available Buka dining fixture.");
      executions.push(execution);
    }
    expect(new Set(executions.map((item) => item.assignment.fixtureId)).size).toBe(2);

    const full = startBukaPopulationVisit(state, eligibleIds[3]!);
    expect(full).toBe(state);
  });

  it("rejects residents from another district and actors without an active eat decision", () => {
    const { state, npcId } = eligibleRuntime();
    const otherDistrict = {
      ...state,
      agents: state.agents.map((item) =>
        item.identity.id === npcId
          ? { ...item, identity: { ...item.identity, homeDistrictId: "oke-fia" as const } }
          : item,
      ),
    };
    expect(startBukaPopulationVisit(otherDistrict, npcId)).toBe(otherDistrict);
    const noDecision = {
      ...state,
      agents: state.agents.map((item) =>
        item.identity.id === npcId ? { ...item, effectiveDecision: undefined } : item,
      ),
    };
    expect(startBukaPopulationVisit(noDecision, npcId)).toBe(noDecision);
  });

  it("retains Buka execution across runtime ticks without inventing a road location", () => {
    const { state, npcId } = eligibleRuntime();
    const started = startBukaPopulationVisit(state, npcId);
    const agent = started.agents.find((item) => item.identity.id === npcId)!;
    expect(
      sameExecutionIntent(
        agent,
        agent.effectiveDecision,
        BUKA_POPULATION_DESTINATION,
        null,
        "routine",
      ),
    ).toBe(true);
  });

  it("records only walkable positions in the actor's currently owned area", () => {
    const { state, npcId } = eligibleRuntime();
    const started = startBukaPopulationVisit(state, npcId);
    expect(confirmBukaPopulationPosition(started, npcId, "hall", [-4.5, 4])).toBe(started);
    expect(confirmBukaPopulationPosition(started, npcId, "forecourt", [100, 100])).toBe(started);
    const updated = confirmBukaPopulationPosition(started, npcId, "forecourt", [-4.5, 6]);
    expect(updated.agents.find((item) => item.identity.id === npcId)?.bukaVisit?.position).toEqual([
      -4.5, 6,
    ]);
  });

  it("changes zone ownership only at the matching authored door endpoints", () => {
    const { state, npcId } = eligibleRuntime();
    const started = startBukaPopulationVisit(state, npcId);
    const atDoor = confirmBukaPopulationPosition(started, npcId, "forecourt", bukaDoors.entrance.fromPoint);
    expect(confirmBukaPopulationDoorCrossing(atDoor, npcId, "entrance", [0, 0])).toBe(atDoor);
    const entered = confirmBukaPopulationDoorCrossing(
      atDoor,
      npcId,
      "entrance",
      bukaDoors.entrance.fromPoint,
    );
    expect(entered.agents.find((item) => item.identity.id === npcId)?.bukaVisit).toMatchObject({
      area: "hall",
      position: bukaDoors.entrance.toPoint,
    });
    const returned = confirmBukaPopulationDoorCrossing(
      entered,
      npcId,
      "entrance",
      bukaDoors.entrance.toPoint,
      "reverse",
    );
    expect(returned.agents.find((item) => item.identity.id === npcId)?.bukaVisit?.area).toBe(
      "forecourt",
    );
  });

  it("plans and confirms dining only after the local entrance crossing", () => {
    const { state, npcId } = eligibleRuntime();
    const started = startBukaPopulationVisit(state, npcId);
    const agent = started.agents.find((item) => item.identity.id === npcId)!;
    const fixtures = bukaDiningFixtures("hall");
    const execution = planPopulationVenueExecution({
      agent,
      scene: BUKA_POPULATION_DESTINATION,
      sceneKind: "food",
      fixtures,
      position: bukaDoors.entrance.toPoint,
      reservedFixtureIds: new Set<string>(),
      occupiedTargets: [],
      approach: (from, fixture) =>
        routeInBuka("hall", from, [fixture.position[0], fixture.position[1]]),
    });
    expect(execution).not.toBeNull();
    const atDoor = confirmBukaPopulationPosition(
      started,
      npcId,
      "forecourt",
      bukaDoors.entrance.fromPoint,
    );
    const atHall = confirmBukaPopulationDoorCrossing(
      atDoor,
      npcId,
      "entrance",
      bukaDoors.entrance.fromPoint,
    );
    const hallAgent = atHall.agents.find((item) => item.identity.id === npcId)!;
    expect(
      confirmPopulationVenueArrival(
        execution!,
        hallAgent,
        execution!.assignment.target,
        atHall.time,
        true,
      )?.startedAt,
    ).toBe((atHall.time.day - 1) * 1440 + atHall.time.hour * 60 + atHall.time.minute);
  });

  it("consumes an existing NPC meal only with confirmed Buka hall-zone evidence", () => {
    const { state, npcId } = eligibleRuntime();
    const started = startBukaPopulationVisit(state, npcId);
    const atDoor = confirmBukaPopulationPosition(
      started,
      npcId,
      "forecourt",
      bukaDoors.entrance.fromPoint,
    );
    const entered = confirmBukaPopulationDoorCrossing(
      atDoor,
      npcId,
      "entrance",
      bukaDoors.entrance.fromPoint,
    );
    const hallAgent = entered.agents.find((item) => item.identity.id === npcId)!;
    const fixtures = bukaDiningFixtures("hall");
    const execution = planPopulationVenueExecution({
      agent: hallAgent,
      scene: BUKA_POPULATION_DESTINATION,
      sceneKind: "food",
      fixtures,
      position: bukaDoors.entrance.toPoint,
      reservedFixtureIds: new Set<string>(),
      occupiedTargets: [],
      approach: (from, fixture) =>
        routeInBuka("hall", from, [fixture.position[0], fixture.position[1]]),
    })!;
    const target = execution.assignment.target;
    const arrivedExecution = confirmPopulationVenueArrival(
      execution,
      hallAgent,
      target,
      entered.time,
      true,
    )!;
    const atTable = confirmBukaPopulationPosition(entered, npcId, "hall", target);
    const now = (entered.time.day - 1) * 1440 + entered.time.hour * 60 + entered.time.minute + 3;
    const time = advanceGameTime(entered.time, 3);
    const meal = {
      itemId: "buka-test-meal",
      name: "Prepared meal",
      quantity: 1,
      preparation: "consumable" as const,
      mealEffect: { hungerRestore: 30, durationMinutes: 3 },
    };
    const withMeal = {
      ...atTable,
      time,
      agents: atTable.agents.map((item) =>
        item.identity.id === npcId
          ? {
              ...item,
              needs: { ...item.needs, hunger: 50 },
              foodInventory: [meal],
              venueExecution: arrivedExecution,
            }
          : item,
      ),
    };
    const evidence: PopulationMealCompletion = {
      scene: BUKA_POPULATION_DESTINATION,
      zoneId: "zone-buka-stall",
      fixtureId: execution.assignment.fixtureId,
      position: target,
      itemId: meal.itemId,
      decisionMinute: 480,
      startedMinute: now - 3,
      completedMinute: now,
      verifiedMinutes: 3,
      completed: true,
      stationAvailable: true,
    };
    const accepted = runtimeConsumeNpcMeal(withMeal, npcId, evidence);
    expect(accepted.accepted).toBe(true);
    expect(accepted.state.agents.find((item) => item.identity.id === npcId)?.needs.hunger).toBe(
      withMeal.agents.find((item) => item.identity.id === npcId)!.needs.hunger + 30,
    );
    expect(
      runtimeConsumeNpcMeal(withMeal, npcId, { ...evidence, zoneId: undefined }).state,
    ).toBe(withMeal);
    expect(
      runtimeConsumeNpcMeal(withMeal, npcId, { ...evidence, fixtureId: undefined }).state,
    ).toBe(withMeal);
    expect(
      runtimeConsumeNpcMeal(withMeal, npcId, { ...evidence, position: [0, 0] as const }).state,
    ).toBe(withMeal);
  });

  it("releases zone ownership only at the authored forecourt spawn", () => {
    const { state, npcId } = eligibleRuntime();
    const started = startBukaPopulationVisit(state, npcId);
    expect(finishBukaPopulationVisit(started, npcId)).toBe(started);
    const atSpawn = confirmBukaPopulationPosition(started, npcId, "forecourt", bukaSpawn);
    const finished = finishBukaPopulationVisit(atSpawn, npcId);
    expect(finished.agents.find((item) => item.identity.id === npcId)?.bukaVisit).toBeUndefined();
    expect(finished.agents.find((item) => item.identity.id === npcId)?.venueApproach).toBeUndefined();
  });
});
