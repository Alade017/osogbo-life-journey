import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME, advanceGameTime } from "@/lib/game-time";
import {
  advancePopulationLocation,
  populationLocationOwner,
  type PopulationAccess,
  type PopulationLocation,
} from "@/game/npc-population-location";
import type { PopulationEnvironment } from "@/game/npc-population-environment";
import type { PopulationScenePortal } from "@/game/npc-population-portal";
import { confirmPopulationPortalEntry } from "@/game/npc-population-portal";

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
const portal: PopulationScenePortal = {
  exterior: {
    destination: { kind: "district", districtId: "old-garage", locationSlug: null, landmarkId: null },
    accessCell: [3, 0],
  },
  interior: destination,
  entry: [1, 1],
  exit: [1, 1],
};
const access: PopulationAccess = {
  rows: ["rrrr"],
  endpointFor: (d) => ({ destination: d, accessCell: [3, 0] }),
  portalFor: (d) => d.kind === "venue" ? portal : null,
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
        portalFor: () => null,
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
  it("travels to the exterior endpoint and waits for explicit portal entry", () => {
    const started = advancePopulationLocation("npc", state, destination, time, environment, access);
    expect(started.journey?.destination).toEqual(portal.exterior);
    const arrivedTime = advanceGameTime(time, 100);
    const arrived = advancePopulationLocation("npc", started, destination, arrivedTime, environment, access);
    expect(arrived.journey).not.toBeNull();
    expect(populationLocationOwner(arrived, arrivedTime)).toEqual(portal.exterior.destination);
    const entered = confirmPopulationPortalEntry({
      location: arrived,
      portal,
      time: arrivedTime,
      environment,
      canWalk: () => true,
      entryReady: true,
    });
    expect(entered?.endpoint.destination).toEqual(destination);
    expect(entered?.journey).toBeNull();
  });
  it("retains one owner and commits direct district arrival only after travel", () => {
    const direct: PopulationAccess = {
      ...access,
      endpointFor: (d) => ({ destination: d, accessCell: [3, 0] }),
      portalFor: () => null,
    };
    const districtDestination = {
      kind: "district",
      districtId: "old-garage",
      locationSlug: null,
      landmarkId: null,
    } as const;
    const started = advancePopulationLocation("npc", state, districtDestination, time, environment, direct);
    expect(started.journey).not.toBeNull();
    expect(populationLocationOwner(started, time)).toEqual(origin);
    const departed = advanceGameTime(time, 6);
    expect(populationLocationOwner(started, departed)).toBeNull();
    expect(advancePopulationLocation("npc", started, null, departed, environment, direct)).toBe(started);
    const arrivedTime = advanceGameTime(time, 100);
    const arrived = advancePopulationLocation("npc", started, districtDestination, arrivedTime, environment, direct);
    expect(arrived.journey).toBeNull();
    expect(arrived.endpoint.destination).toEqual(districtDestination);
  });
  it("cancels an invalidated journey before departure", () => {
    const started = advancePopulationLocation("npc", state, destination, time, environment, access);
    expect(
      advancePopulationLocation("npc", started, null, time, environment, access).journey,
    ).toBeNull();
  });
});
