import { describe, expect, it } from "vitest";
import {
  planPopulationJourney,
  populationJourneyAt,
  type JourneyEndpoint,
} from "@/game/npc-population-travel";
import { advanceGameTime } from "@/lib/game-time";
const origin: JourneyEndpoint = {
  destination: { districtId: "olaiya", kind: "district", locationSlug: null, landmarkId: null },
  accessCell: [0, 0],
};
const destination: JourneyEndpoint = {
  destination: { districtId: "old-garage", kind: "district", locationSlug: null, landmarkId: null },
  accessCell: [3, 0],
};
const time = { day: 1, weekday: 0, hour: 23, minute: 59 };
const args = {
  npcId: "population-npc-000001",
  origin,
  destination,
  mode: "korope" as const,
  availableModes: ["korope", "walking"] as const,
  rows: ["rrrr"],
  time,
};
describe("population journeys", () => {
  it("uses road routes and rejects unavailable or disconnected modes", () => {
    expect(planPopulationJourney(args)?.route).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
    ]);
    expect(planPopulationJourney({ ...args, rows: ["rggr"] })).toBeNull();
    expect(planPopulationJourney({ ...args, mode: "car" })).toBeNull();
    expect(
      planPopulationJourney({ ...args, origin: { ...origin, accessCell: [0, 1] } }),
    ).toBeNull();
  });
  it("requires explicit pedestrian routing for walking", () => {
    expect(planPopulationJourney({ ...args, mode: "walking" })).toBeNull();
    expect(
      planPopulationJourney({
        ...args,
        mode: "walking",
        rows: ["rrrr", "rrrr"],
        pedestrianRoute: [
          [0, 0],
          [0, 1],
          [1, 1],
          [2, 1],
          [3, 1],
          [3, 0],
        ],
      }),
    ).not.toBeNull();
  });
  it("rejects pedestrian paths that jump cells, cross blocked tiles or leave the map", () => {
    const walking = { ...args, mode: "walking" as const };
    expect(
      planPopulationJourney({
        ...walking,
        pedestrianRoute: [[0, 0], [0, 1], [3, 1], [3, 0]],
      }),
    ).toBeNull();
    expect(
      planPopulationJourney({
        ...walking,
        rows: ["rwr", "rrr"],
        pedestrianRoute: [[0, 0], [1, 0], [2, 0]],
      }),
    ).toBeNull();
    expect(
      planPopulationJourney({
        ...walking,
        pedestrianRoute: [[0, 0], [0, 1], [0, 2], [3, 0]],
      }),
    ).toBeNull();
  });
  it("assigns only one scene owner through boarding, travel and arrival across midnight", () => {
    const journey = planPopulationJourney(args)!;
    expect(populationJourneyAt(journey, time)).toMatchObject({
      phase: "waiting",
      scene: origin.destination,
    });
    expect(populationJourneyAt(journey, advanceGameTime(time, 5))).toMatchObject({
      phase: "boarding",
      scene: origin.destination,
    });
    expect(populationJourneyAt(journey, advanceGameTime(time, 6))).toMatchObject({
      phase: "traveling",
      scene: null,
    });
    expect(
      populationJourneyAt(journey, advanceGameTime(time, 6 + journey.travelMinutes)),
    ).toMatchObject({ phase: "disembarking", scene: destination.destination });
    expect(populationJourneyAt(journey, advanceGameTime(time, 100))).toMatchObject({
      phase: "arrived",
      scene: destination.destination,
      position: [3, 0],
    });
  });
});
