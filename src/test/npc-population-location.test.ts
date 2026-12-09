import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME, advanceGameTime } from "@/lib/game-time";
import {
  advancePopulationLocation,
  populationLocationOwner,
  type PopulationAccess,
  type PopulationLocation,
} from "@/game/npc-population-location";
import type { PopulationEnvironment } from "@/game/npc-population-environment";

const origin = {
  kind: "district",
  districtId: "olaiya",
  locationSlug: null,
  landmarkId: null,
} as const;
const destination = {
  kind: "venue",
  districtId: "old-garage",
  locationSlug: "transit-park",
  landmarkId: "transit-park",
} as const;
const state: PopulationLocation = {
  endpoint: { destination: origin, accessCell: [0, 0] },
  journey: null,
};
const access: PopulationAccess = {
  rows: ["rrrr"],
  endpointFor: (d) => ({ destination: d, accessCell: [3, 0] }),
  modesFor: () => ["korope"],
};
const environment: PopulationEnvironment = {
  weather: "sunny",
  events: [],
  closedLocationSlugs: new Set(),
  unsafeDistrictIds: new Set(),
};
const time = INITIAL_GAME_TIME;
describe("population location ownership", () => {
  it("does not invent missing access or enter a closed venue", () => {
    expect(
      advancePopulationLocation("npc", state, destination, time, environment, {
        ...access,
        endpointFor: () => null,
      }),
    ).toBe(state);
    expect(
      advancePopulationLocation(
        "npc",
        state,
        destination,
        time,
        { ...environment, closedLocationSlugs: new Set(["transit-park"]) },
        access,
      ),
    ).toBe(state);
  });
  it("retains one owner and commits arrival only after travel", () => {
    const started = advancePopulationLocation("npc", state, destination, time, environment, access);
    expect(started.journey).not.toBeNull();
    expect(populationLocationOwner(started, time)).toEqual(origin);
    const departed = advanceGameTime(time, 6);
    expect(populationLocationOwner(started, departed)).toBeNull();
    expect(advancePopulationLocation("npc", started, null, departed, environment, access)).toBe(
      started,
    );
    const arrived = advancePopulationLocation(
      "npc",
      started,
      destination,
      advanceGameTime(time, 100),
      environment,
      access,
    );
    expect(arrived.journey).toBeNull();
    expect(arrived.endpoint.destination).toEqual(destination);
  });
  it("cancels an invalidated journey before departure", () => {
    const started = advancePopulationLocation("npc", state, destination, time, environment, access);
    expect(
      advancePopulationLocation("npc", started, null, time, environment, access).journey,
    ).toBeNull();
  });
});
