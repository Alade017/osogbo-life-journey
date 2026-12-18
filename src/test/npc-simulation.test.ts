import { describe, expect, it } from "vitest";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import {
  interactionOutcome,
  NPC_CATALOG,
  npcActivityAt,
  npcFromSavedDefinition,
  relationshipTier,
  socialActionsFor,
  type Relationship,
} from "@/lib/npc-simulation";

const newRelationship: Relationship = {
  friendship: 0,
  romance: 0,
  trust: 0,
  conflict: 0,
  meetings: 0,
  lastInteractionDay: null,
  lastInteractionText: null,
};

describe("NPC routine and social simulation", () => {
  it("follows distinct work schedules and selects a home fallback when a venue is unavailable", () => {
    const lookup = (slug: string) =>
      ["residential", "oja-oba", "aiyegbaju-market"].includes(slug) ? slug : null;
    const adeola = NPC_CATALOG.find((npc) => npc.id === "npc-adeola")!;
    const atWork = npcActivityAt(adeola, { ...INITIAL_GAME_TIME, hour: 9 }, lookup);
    const atNight = npcActivityAt(adeola, { ...INITIAL_GAME_TIME, hour: 2 }, lookup);
    expect(atWork).toMatchObject({
      destinationSlug: "aiyegbaju-market",
      destination: "work",
      label: "selling produce",
      available: true,
    });
    expect(atNight).toMatchObject({
      destinationSlug: "residential",
      destination: "home",
      label: "sleeping",
      available: false,
    });
    expect(NPC_CATALOG.find((npc) => npc.id === "npc-tunde")?.routine[0]!.start).toBe(8);
  });

  it("places fictional residents at the court, mall, and park during their work shifts", () => {
    const lookup = (slug: string) => slug;
    for (const [id, slug] of [
      ["npc-sade", "osogbo-high-court"],
      ["npc-kunle", "osun-mall"],
      ["npc-bisola", "mandela-freedom-park"],
    ]) {
      const npc = NPC_CATALOG.find((person) => person.id === id)!;
      expect(npcActivityAt(npc, { ...INITIAL_GAME_TIME, hour: 10 }, lookup).destinationSlug).toBe(
        slug,
      );
    }
  });

  it("sends NPCs with outdoor routines indoors during rain", () => {
    const lookup = (slug: string) =>
      slug === "residential" || slug === "cultural-district" ? slug : null;
    const tunde = NPC_CATALOG.find((npc) => npc.id === "npc-tunde")!;
    const rainyPark = npcActivityAt(tunde, { ...INITIAL_GAME_TIME, hour: 18 }, lookup, "rainy");
    expect(rainyPark).toMatchObject({
      destinationSlug: "residential",
      destination: "home",
      label: "staying indoors during the rain",
    });
  });

  it("changes relationship dimensions according to conversation and personality", () => {
    const adeola = NPC_CATALOG.find((npc) => npc.id === "npc-adeola")!;
    const greeting = interactionOutcome("greet", adeola, newRelationship);
    expect(greeting.accepted).toBe(true);
    expect(greeting.changes).toMatchObject({ friendship: 2, trust: 1, meetings: 1 });
    const help = interactionOutcome("help", adeola, { ...newRelationship, friendship: 10 });
    expect(help.changes).toMatchObject({ friendship: 5, trust: 7 });
  });

  it("keeps romance unavailable until repeat meetings, friendship, and trust qualify", () => {
    const adeola = NPC_CATALOG.find((npc) => npc.id === "npc-adeola")!;
    expect(socialActionsFor(newRelationship, true)).not.toContain("romance");
    expect(interactionOutcome("romance", adeola, newRelationship).accepted).toBe(false);
    const ready = { ...newRelationship, meetings: 4, friendship: 55, trust: 40 };
    expect(socialActionsFor(ready, true)).toContain("romance");
    expect(interactionOutcome("romance", adeola, ready).changes).toMatchObject({
      romance: 3,
      trust: 2,
    });
  });

  it("unlocks event invitations for friends and supports a returning encounter", () => {
    const adeola = NPC_CATALOG.find((npc) => npc.id === "npc-adeola")!;
    const firstMeeting = interactionOutcome("greet", adeola, newRelationship);
    expect(firstMeeting.accepted).toBe(true);
    const returningFriend = { ...newRelationship, meetings: 2, friendship: 42, trust: 26 };
    expect(socialActionsFor(returningFriend, true)).toContain("invite");
    expect(interactionOutcome("invite", adeola, returningFriend).accepted).toBe(true);
    expect(socialActionsFor({ ...newRelationship, friendship: 39, trust: 40 }, true)).not.toContain(
      "invite",
    );
  });

  it("rejects a socially uncomfortable interaction without awarding progress", () => {
    const bisola = {
      ...NPC_CATALOG.find((npc) => npc.id === "npc-bisola")!,
      personality: "reserved" as const,
    };
    const outcome = interactionOutcome("compliment", bisola, newRelationship);
    expect(outcome.accepted).toBe(false);
    expect(outcome.changes).toEqual({ conflict: 1 });
    expect(relationshipTier({ ...newRelationship, conflict: 60 })).toBe("Strained");
  });

  it("unlocks friendship labels at clear thresholds and does not expose unavailable actions", () => {
    expect(relationshipTier({ ...newRelationship, meetings: 1 })).toBe("Acquaintance");
    expect(relationshipTier({ ...newRelationship, friendship: 75, trust: 60 })).toBe(
      "Close friend",
    );
    expect(socialActionsFor(newRelationship, false)).toEqual([]);
  });
});

describe("NPC schedule consistency", () => {
  const base = NPC_CATALOG[0]!;
  const time = { ...INITIAL_GAME_TIME, hour: 10 };
  it("uses a consistent home fallback for missing work venues", () => {
    expect(
      npcActivityAt(base, time, (slug) => (slug === base.homeSlug ? slug : null)),
    ).toMatchObject({
      destination: "home",
      destinationSlug: base.homeSlug,
      label: "resting at home",
      available: true,
    });
    expect(npcActivityAt(base, time, () => null).available).toBe(false);
  });
  it("prioritizes matching weekday overrides over daily defaults", () => {
    const npc = {
      ...base,
      routine: [
        ...base.routine,
        {
          start: 9,
          end: 12,
          destination: "home" as const,
          activity: "weekend rest",
          weekdays: [5, 6],
        },
      ],
    };
    expect(npcActivityAt(npc, { ...time, weekday: 5 }, (slug) => slug).label).toBe("weekend rest");
    expect(npcActivityAt(npc, { ...time, weekday: 0 }, (slug) => slug).destination).toBe("work");
  });
  it("uses persisted venue IDs and validated schedule entries", () => {
    const npc = npcFromSavedDefinition(
      base,
      {
        name: base.name,
        role: base.role,
        personality: base.personality,
        home_location_id: "home-id",
        work_location_id: "work-id",
        routine: [
          { start: 8, end: 16, place: "work", activity: "working" },
          { start: -1, end: 25, place: "park", activity: "invalid" },
        ],
      },
      (id) => (id === "home-id" ? "residential" : "old-garage"),
    );
    expect(npc.routine).toHaveLength(1);
    expect(npcActivityAt(npc, time, (slug) => slug).destinationSlug).toBe("old-garage");
  });
  it("rejects invitations at the server conflict threshold", () => {
    const strained = { ...newRelationship, friendship: 80, trust: 80, conflict: 50 };
    expect(interactionOutcome("invite", base, strained).accepted).toBe(false);
    expect(socialActionsFor(strained, true)).not.toContain("invite");
    expect(socialActionsFor({ ...strained, conflict: 70 }, true)).toEqual(["greet", "end"]);
  });
});

it("preserves daily schedules and resolves persisted weekend overrides", () => {
  const base = NPC_CATALOG.find((npc) => npc.id === "npc-morenike")!;
  const npc = npcFromSavedDefinition(
    base,
    {
      name: base.name,
      role: base.role,
      personality: base.personality,
      home_location_id: "home-id",
      work_location_id: "work-id",
      routine: [
        { start: 7, end: 15, place: "work", activity: "teaching a class" },
        { start: 7, end: 17, place: "home", activity: "preparing lessons", weekdays: [6] },
      ],
    },
    (id) => (id === "home-id" ? "residential" : "uniosun-main-campus"),
  );
  const lookup = (slug: string) => slug;
  expect(
    npcActivityAt(
      npc,
      {
        ...INITIAL_GAME_TIME,
        weekday: 0,
        hour: 10,
      },
      lookup,
    ).destination,
  ).toBe("work");
  expect(
    npcActivityAt(
      npc,
      {
        ...INITIAL_GAME_TIME,
        weekday: 6,
        hour: 10,
      },
      lookup,
    ).destination,
  ).toBe("home");
});
