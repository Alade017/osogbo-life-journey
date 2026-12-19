import { describe, expect, it } from "vitest";
import {
  sceneActionReceipt,
  sceneObjectActions,
  SIT_DOWN,
  STAND_UP,
} from "@/lib/scene-object-actions";

describe("waiting chairs", () => {
  it("offers Sit down on a seat that is not occupied by the player", () => {
    expect(
      sceneObjectActions({ venueSlug: "community-clinic", kind: "seat", seated: false }),
    ).toEqual([SIT_DOWN]);
  });

  it("offers Stand up once the player is seated", () => {
    expect(
      sceneObjectActions({ venueSlug: "community-clinic", kind: "seat", seated: true }),
    ).toEqual([STAND_UP]);
  });

  it("treats benches as waiting seats too, in any venue", () => {
    expect(sceneObjectActions({ venueSlug: "civic-court", kind: "bench", seated: false })).toEqual([
      SIT_DOWN,
    ]);
    expect(sceneObjectActions({ venueSlug: "anywhere", kind: "bench", seated: false })).toEqual([
      SIT_DOWN,
    ]);
  });
});

describe("reception desks", () => {
  it("gives the hospitals registration and check-in", () => {
    for (const venueSlug of ["community-clinic", "state-hospital"]) {
      const ids = sceneObjectActions({ venueSlug, kind: "counter", seated: false }).map(
        (a) => a.id,
      );
      expect(ids).toEqual(["register", "check-in", "queue"]);
    }
  });

  it("gives the police station incident reporting and case checks", () => {
    const ids = sceneObjectActions({
      venueSlug: "ataoja-police-station",
      kind: "counter",
      seated: false,
    }).map((a) => a.id);
    expect(ids).toEqual(["report", "case-status"]);
  });

  it("gives the high court filing, case checks and hearing dates", () => {
    const ids = sceneObjectActions({
      venueSlug: "civic-court",
      kind: "counter",
      seated: false,
    }).map((a) => a.id);
    expect(ids).toEqual(["file-case", "case-status", "hearing"]);
  });

  it("offers nothing for a counter in a venue without reception services", () => {
    expect(
      sceneObjectActions({ venueSlug: "riverside-food-court", kind: "counter", seated: false }),
    ).toEqual([]);
  });

  it("offers nothing for other furniture kinds", () => {
    expect(
      sceneObjectActions({ venueSlug: "community-clinic", kind: "table", seated: false }),
    ).toEqual([]);
    expect(
      sceneObjectActions({ venueSlug: "community-clinic", kind: "shelf", seated: false }),
    ).toEqual([]);
  });
});

describe("receipts", () => {
  it("has a local receipt for every reception action and both seat actions", () => {
    const ids = new Set<string>([
      SIT_DOWN.id,
      STAND_UP.id,
      ...["community-clinic", "state-hospital", "ataoja-police-station", "civic-court"].flatMap(
        (venueSlug) =>
          sceneObjectActions({ venueSlug, kind: "counter", seated: false }).map((a) => a.id),
      ),
    ]);
    for (const id of ids) {
      expect(sceneActionReceipt(id), id).not.toBe("");
    }
  });

  it("says plainly when a service is not connected yet", () => {
    expect(sceneActionReceipt("case-status")).toContain("not connected yet");
  });
});
