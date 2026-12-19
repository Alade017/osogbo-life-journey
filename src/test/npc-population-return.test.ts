import { describe, expect, it } from "vitest";
import { neighborhoodAreaForSlug } from "@/game/neighborhood-model";
import {
  populationNeighborhoodReturnRoute,
  confirmPopulationNeighborhoodReturn,
  confirmPopulationResidentialDoorArrival,
} from "@/game/npc-population-neighborhood";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
describe("local population return", () => {
  it("uses authored endpoints and refuses a blocked route", () => {
    const area = neighborhoodAreaForSlug("oja-oba");
    expect(populationNeighborhoodReturnRoute(area, () => false)).toBeNull();
    const route = populationNeighborhoodReturnRoute(area, () => true);
    expect(route).not.toBeNull();
    expect(area.paths?.some((path) => path.from === route!.start || path.to === route!.start)).toBe(
      true,
    );
    expect(
      area.paths?.some((path) => path.from === route!.target || path.to === route!.target),
    ).toBe(true);
  });

  it("routes to an assigned residential approach instead of the generic home marker", () => {
    const area = neighborhoodAreaForSlug("oja-oba");
    const target = { x: 275, y: 415 };
    const visited: Array<{ x: number; y: number }> = [];
    const route = populationNeighborhoodReturnRoute(
      area,
      (_from, to) => {
        visited.push(to);
        return to.x === target.x && to.y === target.y;
      },
      target,
    );
    expect(route?.target).toEqual(target);
    expect(visited.every((point) => point === target)).toBe(true);
  });
  it("accepts only a nearby arrival for the current neighborhood owner", () => {
    const state = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = state.agents.find((item) => item.identity.homeDistrictId === "oja-oba")!;
    const ready = {
      ...state,
      agents: state.agents.map((item) =>
        item === agent
          ? {
              ...item,
              location: {
                endpoint: {
                  destination: {
                    kind: "district" as const,
                    districtId: "oja-oba",
                    locationSlug: null,
                    landmarkId: null,
                  },
                  accessCell: [24, 2] as const,
                },
                journey: null,
              },
              neighborhoodReturn: { sceneSlug: "oja-oba", status: "walking" as const },
            }
          : item,
      ),
    };
    const target = { x: 10, y: 10 };
    expect(
      confirmPopulationNeighborhoodReturn(
        ready,
        agent.identity.id,
        "oja-oba",
        { x: 0, y: 0 },
        target,
        1,
      ),
    ).toBe(ready);
    expect(
      confirmPopulationNeighborhoodReturn(ready, agent.identity.id, "wrong", target, target, 1),
    ).toBe(ready);
    const arrived = confirmPopulationNeighborhoodReturn(
      ready,
      agent.identity.id,
      "oja-oba",
      target,
      target,
      1,
    );
    expect(
      arrived.agents.find((item) => item.identity.id === agent.identity.id)?.neighborhoodReturn
        ?.status,
    ).toBe("arrived");
  });
  it("confirms the assigned doorway only after a physical second-leg arrival", () => {
    const base = createPopulationRuntime("player", INITIAL_GAME_TIME);
    const agent = base.agents.find((item) => item.identity.homeDistrictId === "oja-oba")!;
    const home = {
      npcId: agent.identity.id,
      compoundId: "compound-oja-oba-01",
      sceneSlug: "oja-oba",
      districtId: "oja-oba" as const,
      approach: { x: 100, y: 200 },
      entrance: { x: 104, y: 206 },
      entranceIndex: 0 as const,
    };
    const state = {
      ...base,
      agents: base.agents.map((item) =>
        item === agent
          ? {
              ...item,
              residentialHome: home,
              location: {
                endpoint: {
                  destination: {
                    kind: "district" as const,
                    districtId: "oja-oba",
                    locationSlug: null,
                    landmarkId: null,
                  },
                  accessCell: [24, 2] as const,
                },
                journey: null,
              },
              neighborhoodReturn: {
                sceneSlug: "oja-oba",
                status: "arrived" as const,
                position: home.approach,
              },
            }
          : item,
      ),
    };
    expect(confirmPopulationResidentialDoorArrival(
      state, agent.identity.id, "wrong-scene", home.entrance, 0.2,
    )).toBe(state);
    expect(confirmPopulationResidentialDoorArrival(
      state, agent.identity.id, "oja-oba", { x: 90, y: 190 }, 0.2,
    )).toBe(state);
    const skippedGate = {
      ...state,
      agents: state.agents.map((item) =>
        item === agent
          ? {
              ...item,
              neighborhoodReturn: {
                ...item.neighborhoodReturn!,
                position: { x: 0, y: 0 },
              },
            }
          : item,
      ),
    };
    expect(confirmPopulationResidentialDoorArrival(
      skippedGate, agent.identity.id, "oja-oba", home.entrance, 0.2,
    )).toBe(skippedGate);
    const arrived = confirmPopulationResidentialDoorArrival(
      state, agent.identity.id, "oja-oba", home.entrance, 0.2,
    );
    expect(arrived.agents.find((item) => item.identity.id === agent.identity.id)
      ?.neighborhoodReturn?.position).toEqual(home.entrance);
  });

});
