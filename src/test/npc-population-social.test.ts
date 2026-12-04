import { describe, expect, it } from "vitest";
import { NPC_POPULATION } from "@/game/npc-population";
import {
  applyPopulationSocialAction,
  initialPopulationRelationship,
  populationSocialActions,
  populationSocialProfile,
  populationRelationshipTier,
} from "@/game/npc-population-social";
import { advanceGameTime } from "@/lib/game-time";

const npc = NPC_POPULATION.find((n) => n.source === "generated")!;
const time = { day: 1, weekday: 0, hour: 10, minute: 0 };
const context = { sameScene: true, nearby: true, available: true, moving: false };
const relationship = initialPopulationRelationship();
const args = { npc, relationship, time, context, action: "greet" as const };

describe("generated NPC relationships", () => {
  it("generates stable social profiles with distinct interests", () => {
    expect(populationSocialProfile(npc)).toEqual(populationSocialProfile(npc));
    expect(new Set(populationSocialProfile(npc).interests).size).toBe(2);
  });
  it("requires proximity and availability and excludes authored NPCs", () => {
    expect(
      applyPopulationSocialAction({ ...args, context: { ...context, nearby: false } }).relationship,
    ).toBe(relationship);
    expect(
      applyPopulationSocialAction({ ...args, context: { ...context, moving: true } }).accepted,
    ).toBe(false);
    expect(populationSocialActions(NPC_POPULATION[0]!, relationship, time, context)).toEqual([]);
  });
  it("remembers greetings and prevents rapid repeated gains", () => {
    const first = applyPopulationSocialAction(args);
    expect(first.accepted).toBe(true);
    expect(populationRelationshipTier(first.relationship)).toBe("Acquaintance");
    expect(
      applyPopulationSocialAction({ ...args, relationship: first.relationship }).relationship,
    ).toBe(first.relationship);
    const later = applyPopulationSocialAction({
      ...args,
      relationship: first.relationship,
      time: advanceGameTime(time, 5),
    });
    expect(later.message).toBe("Good to see you again.");
    expect(later.relationship.encounters).toBe(2);
  });
  it("limits memory and relationship values over many interactions", () => {
    let current = relationship;
    for (let i = 0; i < 120; i++)
      current = applyPopulationSocialAction({
        ...args,
        relationship: current,
        time: advanceGameTime(time, i * 5),
      }).relationship;
    expect(current.memories).toHaveLength(12);
    expect(current.friendship).toBe(100);
    expect(current.trust).toBe(100);
    expect(populationRelationshipTier(current)).toBe("Close friend");
  });
  it("gates invitations and allows conflict recovery", () => {
    expect(populationSocialActions(npc, relationship, time, context)).not.toContain("invite");
    const strained = { ...relationship, conflict: 60 };
    expect(populationSocialActions(npc, strained, time, context)).toEqual(["greet", "apologize"]);
    expect(
      applyPopulationSocialAction({ ...args, relationship: strained, action: "apologize" })
        .relationship.conflict,
    ).toBe(48);
  });
});
