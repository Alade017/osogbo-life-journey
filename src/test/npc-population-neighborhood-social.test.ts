import { describe, expect, it } from "vitest";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { populationNeighborhoodConversationApproaches } from "@/game/npc-population-neighborhood";
import type { PopulationRuntime } from "@/game/npc-population-runtime";

const base = createPopulationRuntime("player", INITIAL_GAME_TIME);
const scene = {
  kind: "venue",
  districtId: "oke-fia",
  locationSlug: "freedom-park",
  landmarkId: "freedom-park",
} as const;
const districtScene = { kind: "district", districtId: "oke-fia", locationSlug: null, landmarkId: null } as const;
const minute = (base.time.day - 1) * 1440 + base.time.hour * 60 + base.time.minute;
const candidates = base.agents.slice(0, 4).map((agent, index) => ({
  ...agent,
  identity: { ...agent.identity, source: "generated" as const, homeDistrictId: "oke-fia" },
  destination: scene,
  location: {
    endpoint: { destination: districtScene, accessCell: [0, 0] as const },
    journey: null,
  },
  reaction: "routine" as const,
  effectiveDecision: { activity: "socialize" as const, place: "park", reason: "social", startedAt: minute },
}));
const runtime: PopulationRuntime = { ...base, agents: candidates };
const residents = candidates.map((agent, index) => ({
  id: agent.identity.id,
  position: { x: index * 3, y: index % 2 },
}));

describe("neighborhood conversation rendezvous", () => {
  it("pairs generated residents with local district ownership deterministically", () => {
    const first = populationNeighborhoodConversationApproaches(runtime, "oke-fia", residents, () => true);
    const second = populationNeighborhoodConversationApproaches(runtime, "oke-fia", residents, () => true);
    expect(first).toEqual(second);
    expect(first).toHaveLength(4);
    expect(new Set(first.map((entry) => entry.npcId)).size).toBe(4);
    for (const entry of first) {
      const partner = first.find((candidate) => candidate.npcId === entry.partnerId);
      expect(partner?.partnerId).toBe(entry.npcId);
      expect(partner?.session).toBe(entry.session);
      expect(Math.hypot(entry.target.x - partner!.target.x, entry.target.y - partner!.target.y)).toBeCloseTo(0.96);
    }
  });

  it("does not assign a pair when either route is blocked", () => {
    const result = populationNeighborhoodConversationApproaches(runtime, "oke-fia", residents.slice(0, 2), () => false);
    expect(result).toEqual([]);
  });

  it("does not pair residents with different scene ownership or non-social intentions", () => {
    const invalid: PopulationRuntime = {
      ...runtime,
      agents: runtime.agents.map((agent, index) => index === 1
        ? { ...agent, effectiveDecision: { ...agent.effectiveDecision!, activity: "work" } }
        : agent),
    };
    expect(populationNeighborhoodConversationApproaches(invalid, "oke-fia", residents.slice(0, 2), () => true)).toEqual([]);
    const differentVenues: PopulationRuntime = {
      ...runtime,
      agents: runtime.agents.map((agent, index) => index === 1
        ? { ...agent, destination: { ...scene, locationSlug: "another-park", landmarkId: "another-park" } }
        : agent),
    };
    expect(populationNeighborhoodConversationApproaches(differentVenues, "oke-fia", residents.slice(0, 2), () => true)).toEqual([]);
  });

  it("rejects residents already travelling or targeting a venue outside their home district", () => {
    const invalid: PopulationRuntime = {
      ...runtime,
      agents: runtime.agents.map((agent, index) => index === 1
        ? {
            ...agent,
            destination: { ...scene, districtId: "olaiya" },
          }
        : agent),
    };
    expect(populationNeighborhoodConversationApproaches(invalid, "oke-fia", residents.slice(0, 2), () => true)).toEqual([]);
    const travelling: PopulationRuntime = {
      ...runtime,
      agents: runtime.agents.map((agent, index) => index === 1
        ? { ...agent, location: { ...agent.location!, journey: { startedAt: minute } as never } }
        : agent),
    };
    expect(populationNeighborhoodConversationApproaches(travelling, "oke-fia", residents.slice(0, 2), () => true)).toEqual([]);
  });

  it("leaves an unmatched resident without a fabricated partner", () => {
    const result = populationNeighborhoodConversationApproaches(runtime, "oke-fia", residents.slice(0, 3), () => true);
    expect(result).toHaveLength(2);
    expect(new Set(result.map((entry) => entry.npcId)).size).toBe(2);
  });
});
