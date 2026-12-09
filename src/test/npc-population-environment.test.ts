import { describe, expect, it } from "vitest";
import { NPC_POPULATION } from "@/game/npc-population";
import {
  populationEnvironmentReaction,
  populationWeatherTravelMinutes,
  type PopulationEnvironment,
} from "@/game/npc-population-environment";
import type { CityEventOccurrence } from "@/lib/city-event-service";
import { populationSeed } from "@/game/npc-population";

const npc = NPC_POPULATION.find((n) => n.source === "generated")!;
const time = { day: 1, weekday: 0, hour: 8, minute: 0 };
const decision = {
  activity: "recreation",
  place: "park",
  reason: "schedule",
  startedAt: 0,
} as const;
const environment: PopulationEnvironment = {
  weather: "sunny",
  events: [],
  closedLocationSlugs: new Set(),
  unsafeDistrictIds: new Set(),
};
const destination = {
  kind: "venue",
  districtId: "riverside",
  locationSlug: "neighborhood-play-park",
  landmarkId: "neighborhood-play-park",
} as const;
const args = {
  npc,
  decision,
  destination,
  currentDistrictId: npc.homeDistrictId,
  time,
  environment,
};
describe("NPC environmental reactions", () => {
  it("shelters optional outdoor routines in rain without replacing urgent needs", () => {
    const rainy = { ...environment, weather: "heavy-rain" as const };
    expect(populationEnvironmentReaction({ ...args, environment: rainy })).toMatchObject({
      reason: "rain",
      decision: { place: "home" },
    });
    const urgent = { ...decision, reason: "social" as const, activity: "socialize" as const };
    expect(
      populationEnvironmentReaction({ ...args, decision: urgent, environment: rainy }).decision,
    ).toBe(urgent);
  });
  it("flags unsafe destinations and closed urgent facilities instead of inventing access", () => {
    expect(
      populationEnvironmentReaction({
        ...args,
        environment: { ...environment, unsafeDistrictIds: new Set(["riverside"]) },
      }).reason,
    ).toBe("safety");
    expect(
      populationEnvironmentReaction({
        ...args,
        environment: { ...environment, closedLocationSlugs: new Set([destination.locationSlug]) },
      }).reason,
    ).toBe("closure");
  });
  it("selects eligible active events deterministically and ignores cancelled events", () => {
    let id = 0;
    while (populationSeed(npc.id + ":event-" + id) % 4 !== 0) id++;
    const event: CityEventOccurrence = {
      occurrenceId: "event-" + id,
      id: "festival",
      title: "Festival",
      description: "Community event",
      locationSlug: "neighborhood-play-park",
      locationName: "Park",
      landmarkId: "neighborhood-play-park",
      districtId: "riverside",
      startsAt: "2026-01-01T00:00:00Z",
      endsAt: "2026-01-02T00:00:00Z",
      status: "active",
      joined: false,
    };
    expect(
      populationEnvironmentReaction({ ...args, environment: { ...environment, events: [event] } })
        .reason,
    ).toBe("event");
    expect(
      populationEnvironmentReaction({
        ...args,
        environment: { ...environment, events: [{ ...event, status: "cancelled" }] },
      }).reason,
    ).toBe("routine");
  });
  it("reuses shared travel weather and traffic rules", () => {
    expect(populationWeatherTravelMinutes(20, "korope", time, "heavy-rain")).toBe(29);
    expect(populationWeatherTravelMinutes(20, "walking", time, "heavy-rain")).toBe(24);
  });
});
