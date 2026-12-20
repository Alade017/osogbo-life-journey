import { describe, expect, it } from "vitest";
import {
  parkStopActions,
  sceneActionReceipt,
  sceneObjectActions,
  sceneSheetSubtitle,
  SIT_DOWN,
  STAND_UP,
  timedActionSeconds,
} from "@/lib/scene-object-actions";

const ids = (input: Parameters<typeof sceneObjectActions>[0]) =>
  sceneObjectActions(input).map((action) => action.id);

describe("waiting chairs", () => {
  it("offers Sit down on a seat that is not occupied by the player", () => {
    expect(
      sceneObjectActions({
        venueSlug: "community-clinic",
        fixtureId: "clinic-seats",
        kind: "seat",
        seated: false,
      }).slice(0, 1),
    ).toEqual([SIT_DOWN]);
  });

  it("offers Stand up once the player is seated", () => {
    expect(
      sceneObjectActions({
        venueSlug: "community-clinic",
        fixtureId: "clinic-seats",
        kind: "seat",
        seated: true,
      })[0],
    ).toEqual(STAND_UP);
  });

  it("treats benches as waiting seats in any venue", () => {
    expect(
      ids({ venueSlug: "civic-court", fixtureId: "court-bench", kind: "bench", seated: false }),
    ).toEqual(["sit-down"]);
  });
});

describe("clinic", () => {
  it("adds a queue check to the waiting seats", () => {
    expect(
      ids({
        venueSlug: "community-clinic",
        fixtureId: "clinic-seats",
        kind: "seat",
        seated: false,
      }),
    ).toEqual(["sit-down", "check-queue"]);
  });

  it("gives the clinic reception its registration services", () => {
    expect(
      ids({
        venueSlug: "community-clinic",
        fixtureId: "clinic-reception",
        kind: "counter",
        seated: false,
      }),
    ).toEqual(["register", "check-in", "check-queue"]);
  });

  it("gives the care station symptom and test actions", () => {
    expect(
      ids({
        venueSlug: "community-clinic",
        fixtureId: "clinic-care",
        kind: "display",
        seated: false,
      }),
    ).toEqual(["describe-symptoms", "ask-test"]);
  });
});

describe("reception desks", () => {
  it("gives the state hospital the same registration services", () => {
    expect(
      ids({ venueSlug: "state-hospital", fixtureId: "reception", kind: "counter", seated: false }),
    ).toEqual(["register", "check-in", "check-queue"]);
  });

  it("gives the police station incident reporting and case checks", () => {
    expect(
      ids({
        venueSlug: "ataoja-police-station",
        fixtureId: "intake",
        kind: "counter",
        seated: false,
      }),
    ).toEqual(["report", "case-status"]);
  });

  it("gives the high court filing, case checks and hearing dates", () => {
    expect(
      ids({ venueSlug: "civic-court", fixtureId: "local-counter", kind: "counter", seated: false }),
    ).toEqual(["file-case", "case-status", "hearing"]);
  });

  it("offers nothing for a counter in a venue without reception services", () => {
    expect(
      sceneObjectActions({
        venueSlug: "unlisted-venue",
        fixtureId: "front",
        kind: "counter",
        seated: false,
      }),
    ).toEqual([]);
  });
});

describe("riverside food court", () => {
  it("lets the player sit at the communal and terrace tables, then clear them", () => {
    expect(
      ids({
        venueSlug: "riverside-food-court",
        fixtureId: "communal",
        kind: "table",
        seated: false,
      }),
    ).toEqual(["sit-down", "clear-table"]);
    expect(
      ids({ venueSlug: "riverside-food-court", fixtureId: "terrace", kind: "table", seated: true }),
    ).toEqual(["stand-up", "clear-table"]);
  });

  it("does not seat the player at a table outside the listed food court tables", () => {
    expect(
      ids({ venueSlug: "riverside-food-court", fixtureId: "kiosk", kind: "table", seated: false }),
    ).toEqual([]);
  });

  it("gives the meal counters ordering and menu actions", () => {
    expect(
      ids({
        venueSlug: "riverside-food-court",
        fixtureId: "grill",
        kind: "counter",
        seated: false,
      }),
    ).toEqual(["order-meal", "ask-menu"]);
  });
});

describe("elegance tech hub", () => {
  it("gives the presentation screen a demo and the shelf an equipment check", () => {
    expect(
      ids({
        venueSlug: "elegance-tech-hub",
        fixtureId: "tech-screen",
        kind: "screen",
        seated: false,
      }),
    ).toEqual(["watch-demo"]);
    expect(
      ids({
        venueSlug: "elegance-tech-hub",
        fixtureId: "tech-shelf",
        kind: "shelf",
        seated: false,
      }),
    ).toEqual(["check-equipment"]);
  });

  it("offers nothing on the worktable, which keeps its work-mode pill", () => {
    expect(
      sceneObjectActions({
        venueSlug: "elegance-tech-hub",
        fixtureId: "tech-worktable",
        kind: "table",
        seated: false,
      }),
    ).toEqual([]);
  });
});

describe("elegance showroom stations", () => {
  const station = (fixtureId: string) =>
    ids({ venueSlug: "elegance-tech-hub", fixtureId, kind: "display", seated: false });

  it("gives the laptop and desktop displays trial, spec and sales actions", () => {
    expect(station("laptops")).toEqual(["try-it", "compare-specs", "sales-assistant"]);
    expect(station("desktops")).toEqual(["try-it", "compare-specs", "sales-assistant"]);
  });

  it("gives the comparison tables a model comparison", () => {
    expect(station("laptops-extra")).toEqual(["compare-models"]);
    expect(station("desktops-extra")).toEqual(["compare-models"]);
  });

  it("gives the reception demo booking and repair enquiries", () => {
    expect(station("reception")).toEqual(["book-demo", "ask-repair"]);
  });

  it("gives checkout receipt and payment actions, each with a receipt", () => {
    expect(station("checkout")).toEqual(["check-receipt", "pay-device"]);
    for (const id of ["check-receipt", "pay-device", "try-it", "book-demo"]) {
      expect(sceneActionReceipt(id)).not.toBe("");
    }
  });
});

describe("receipts and subtitles", () => {
  it("has a local receipt for every action it can offer", () => {
    const venues: Record<string, Array<[string, string]>> = {
      "community-clinic": [
        ["clinic-seats", "seat"],
        ["clinic-reception", "counter"],
        ["clinic-care", "display"],
      ],
      "state-hospital": [["reception", "counter"]],
      "ataoja-police-station": [["intake", "counter"]],
      "civic-court": [["local-counter", "counter"]],
      "riverside-food-court": [
        ["communal", "table"],
        ["grill", "counter"],
      ],
      "elegance-tech-hub": [
        ["tech-screen", "screen"],
        ["tech-shelf", "shelf"],
      ],
    };
    for (const [venueSlug, fixtures] of Object.entries(venues)) {
      for (const [fixtureId, kind] of fixtures) {
        for (const seated of [false, true]) {
          for (const action of sceneObjectActions({
            venueSlug,
            fixtureId,
            kind: kind as Parameters<typeof sceneObjectActions>[0]["kind"],
            seated,
          })) {
            expect(sceneActionReceipt(action.id), `${venueSlug}/${action.id}`).not.toBe("");
          }
        }
      }
    }
  });

  it("says plainly when a service is not connected yet", () => {
    expect(sceneActionReceipt("case-status")).toContain("not connected yet");
  });

  it("names the sheet subtitle by object kind", () => {
    expect(sceneSheetSubtitle("seat")).toBe("Waiting seat");
    expect(sceneSheetSubtitle("counter")).toBe("Reception desk");
    expect(sceneSheetSubtitle("table")).toBe("Table");
    expect(sceneSheetSubtitle("bench")).toBe("Waiting seat");
  });
});

describe("timed actions", () => {
  it("runs the comparison for 10 seconds and reports it done", () => {
    expect(timedActionSeconds("compare-models")).toBe(10);
    expect(sceneActionReceipt("compare-models")).toBe("You compared the two models.");
  });

  it("has no duration for untimed actions", () => {
    expect(timedActionSeconds("try-it")).toBeNull();
  });
});

describe("indoor service counters", () => {
  const counter = (venueSlug: string, fixtureId: string) =>
    ids({ venueSlug, fixtureId, kind: "counter", seated: false });

  it.each([
    ["cedar-bank", "cedar-teller", ["bank-deposit", "bank-enquiry"]],
    ["meridian-bank", "meridian-service", ["bank-open", "bank-card"]],
    ["old-town-library", "library-desk", ["library-borrow", "library-find"]],
    ["fish-market", "fish-counter", ["market-buy", "market-catch"]],
    ["lagoon-hotel", "hotel-reception", ["hotel-check-in", "hotel-rooms"]],
    ["fuel-and-go", "fuel-counter", ["fuel-pay", "fuel-services"]],
  ])("offers service actions at the %s counter", (venueSlug, fixtureId, expected) => {
    expect(counter(venueSlug, fixtureId)).toEqual(expected);
  });

  it("gives every new counter action a receipt", () => {
    for (const venueSlug of [
      "cedar-bank",
      "meridian-bank",
      "old-town-library",
      "fish-market",
      "lagoon-hotel",
      "fuel-and-go",
    ]) {
      const fixtureId = {
        "cedar-bank": "cedar-teller",
        "meridian-bank": "meridian-service",
        "old-town-library": "library-desk",
        "fish-market": "fish-counter",
        "lagoon-hotel": "hotel-reception",
        "fuel-and-go": "fuel-counter",
      }[venueSlug] as string;
      for (const id of counter(venueSlug, fixtureId)) {
        expect(sceneActionReceipt(id)).not.toBe("");
      }
    }
  });
});

describe("freedom park objects", () => {
  const park = (stopId: string, seated = false) =>
    parkStopActions({ stopId, seated }).map((action) => action.id);

  it("offers a timed swing ride", () => {
    expect(park("swings")).toEqual(["swing"]);
    expect(timedActionSeconds("swing")).toBe(10);
  });

  it("offers sitting at shaded seating and the lounge, and standing once seated", () => {
    expect(park("seating")).toEqual(["sit-down"]);
    expect(park("seating", true)).toEqual(["stand-up"]);
    expect(park("lounge")).toEqual(["sit-down", "order-drink"]);
    expect(park("lounge", true)).toEqual(["stand-up", "order-drink"]);
  });

  it("offers the snack bar, splash pad and restrooms", () => {
    expect(park("snack")).toEqual(["order-snack", "park-menu"]);
    expect(park("splash")).toEqual(["cool-off"]);
    expect(park("restrooms")).toEqual(["use-restroom"]);
  });

  it("offers playground games", () => {
    expect(park("playground")).toEqual(["play-hopscotch", "kick-ball", "climb-frame"]);
  });

  it("gives every park action a receipt", () => {
    for (const stopId of [
      "swings",
      "seating",
      "lounge",
      "snack",
      "splash",
      "restrooms",
      "playground",
    ]) {
      for (const id of park(stopId, true)) {
        expect(sceneActionReceipt(id)).not.toBe("");
      }
    }
  });
});
