import type { GameTime } from "@/lib/game-time";
import { weatherForDay, type Weather } from "@/lib/world-simulation";
import type { CityEventSnapshot } from "@/lib/city-event-service";
import type { PopulationEnvironment } from "./npc-population-environment";

export type PopulationEnvironmentInputs = Readonly<{
  weather?: Weather;
  cityEvents?: CityEventSnapshot;
  closedLocationSlugs: ReadonlySet<string>;
  unsafeDistrictIds: ReadonlySet<string>;
}>;

/** Consume existing snapshots only; no polling, joins, external weather or inferred hazards. */
export function populationEnvironmentFromSnapshots(
  time: GameTime,
  inputs: PopulationEnvironmentInputs,
): PopulationEnvironment {
  return {
    weather: inputs.weather ?? weatherForDay(time.day),
    events: (inputs.cityEvents?.events ?? []).filter((event) => event.status === "active"),
    closedLocationSlugs: inputs.closedLocationSlugs,
    unsafeDistrictIds: inputs.unsafeDistrictIds,
  };
}
