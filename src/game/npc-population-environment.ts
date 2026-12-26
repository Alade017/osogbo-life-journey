import type { GameTime } from "@/lib/game-time";
import { travelConditionAdjustment, type Weather } from "@/lib/world-simulation";
import type { CityEventOccurrence } from "@/lib/city-event-service";
import { resolveOsogboDistrictId } from "@/lib/osogbo-districts";
import { populationSeed, type PopulationIdentity } from "./npc-population";
import type { NpcDecision } from "./npc-population-needs";
import type { PopulationDestination } from "./npc-population-movement";

export type PopulationEnvironment = Readonly<{
  weather: Weather;
  events: readonly CityEventOccurrence[];
  closedLocationSlugs: ReadonlySet<string>;
  /** Explicit game-world hazard information, not inferred from an event title. */
  unsafeDistrictIds: ReadonlySet<string>;
}>;
export type EnvironmentReaction = Readonly<{
  decision: NpcDecision;
  eventDestination: PopulationDestination | null;
  reason: "routine" | "rain" | "closure" | "safety" | "event";
}>;

const unchanged = (decision: NpcDecision): EnvironmentReaction => ({
  decision,
  eventDestination: null,
  reason: "routine",
});
const shelter = (
  decision: NpcDecision,
  reason: "rain" | "closure" | "safety",
  time: GameTime,
): EnvironmentReaction => ({
  decision: {
    ...decision,
    activity: "rest",
    place: "home",
    startedAt: (time.day - 1) * 1440 + time.hour * 60 + time.minute,
  },
  eventDestination: null,
  reason,
});

/** An environmental overlay, not a replacement for the need engine.
 * Caller must retain the original decision and resolve safe access before movement.
 * City events already carry server-derived status; do not compare their real timestamps to game time.
 */
export function populationEnvironmentReaction(args: {
  npc: PopulationIdentity;
  decision: NpcDecision;
  destination: PopulationDestination | null;
  currentDistrictId: string | null;
  time: GameTime;
  environment: PopulationEnvironment;
}): EnvironmentReaction {
  const { npc, decision, destination, currentDistrictId, time, environment } = args;
  if (npc.source !== "generated") return unchanged(decision);
  const unsafe = (id: string | null | undefined) => !!id && environment.unsafeDistrictIds.has(id);
  const closed = (slug: string | null | undefined) =>
    !!slug && environment.closedLocationSlugs.has(slug);
  // A shelter intent does not authorize traveling into an unsafe home district.
  if (unsafe(currentDistrictId) || unsafe(destination?.districtId)) {
    return { decision, eventDestination: null, reason: "safety" };
  }
  if (closed(destination?.locationSlug)) {
    if (decision.reason !== "schedule")
      return { decision, eventDestination: null, reason: "closure" };
    if (unsafe(npc.homeDistrictId)) return { decision, eventDestination: null, reason: "safety" };
    return shelter(decision, "closure", time);
  }
  if (decision.reason !== "schedule") return unchanged(decision);
  const rain = environment.weather === "rainy" || environment.weather === "heavy-rain";
  if (rain && decision.place === "park") {
    if (unsafe(npc.homeDistrictId)) return { decision, eventDestination: null, reason: "safety" };
    return shelter(decision, "rain", time);
  }
  if (rain || decision.activity !== "recreation") return unchanged(decision);
  const candidates = environment.events
    .filter(
      (event) =>
        event.status === "active" &&
        !closed(event.locationSlug) &&
        !unsafe(resolveOsogboDistrictId(event.districtId, event.landmarkId, event.locationSlug)) &&
        populationSeed(npc.id + ":" + event.occurrenceId) % 4 === 0,
    )
    .sort((a, b) => a.occurrenceId.localeCompare(b.occurrenceId));
  const event = candidates[0];
  if (!event) return unchanged(decision);
  return {
    decision,
    reason: "event",
    eventDestination: {
      kind: "venue",
      districtId: resolveOsogboDistrictId(event.districtId, event.landmarkId, event.locationSlug),
      locationSlug: event.locationSlug,
      landmarkId: event.landmarkId,
    },
  };
}

/** Apply existing weather/traffic adjustments once, at planning time. */
export function populationWeatherTravelMinutes(
  baseMinutes: number,
  mode: string,
  time: GameTime,
  weather: Weather,
): number {
  const conditions = travelConditionAdjustment(mode, time, weather);
  return Math.max(
    1,
    Math.ceil(baseMinutes * conditions.minutesMultiplier) + conditions.extraMinutes,
  );
}
