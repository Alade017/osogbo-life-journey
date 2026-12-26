import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import {
  confirmPopulationPortalEntry,
  confirmPopulationPortalExit,
  type PopulationScenePortal,
} from "@/game/npc-population-portal";
import { populationNeighborhoodOwnsActor } from "@/game/npc-population-neighborhood";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
const portal: PopulationScenePortal = {
  exterior: {
    destination: { kind: "district", districtId: "oja-oba", locationSlug: null, landmarkId: null },
    accessCell: [24, 2],
  },
  interior: {
    kind: "venue",
    districtId: "oja-oba",
    locationSlug: "oja-oba",
    landmarkId: "oja-oba-market",
  },
  entry: [0, 25],
  exit: [0, 25],
};
const location = { endpoint: portal.exterior, journey: null };
const args = {
  location,
  portal,
  time: INITIAL_GAME_TIME,
  environment: {
    weather: "sunny" as const,
    events: [],
    closedLocationSlugs: new Set<string>(),
    unsafeDistrictIds: new Set<string>(),
  },
  canWalk: () => true,
  entryReady: true,
};
describe("population scene portal", () => {
  it("requires explicit entry confirmation and exact exterior endpoint", () => {
    expect(confirmPopulationPortalEntry({ ...args, entryReady: false })).toBeNull();
    expect(confirmPopulationPortalEntry({ ...args, canWalk: () => false })).toBeNull();
    expect(
      confirmPopulationPortalEntry({
        ...args,
        location: { ...location, endpoint: { ...portal.exterior, accessCell: [24, 0] } },
      }),
    ).toBeNull();
    const entered = confirmPopulationPortalEntry(args)!;
    expect(entered.endpoint.destination).toEqual(portal.interior);
    expect(confirmPopulationPortalExit(entered, portal, [0, 20])).toBeNull();
    expect(confirmPopulationPortalExit(entered, portal, portal.exit)).toEqual(location);
  });
  it("excludes a venue-owned identity from its neighborhood", () => {
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = state.agents[0]!;
    const entered = confirmPopulationPortalEntry(args)!;
    expect(
      populationNeighborhoodOwnsActor(
        { ...state, agents: [{ ...agent, location: entered }] },
        agent.identity.id,
        "oja-oba",
      ),
    ).toBe(false);
  });
});
