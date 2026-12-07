import { describe, expect, it } from "vitest";
import {
  emptyCityEventStore,
  planCityEventPopups,
  type CityEventPopupStore,
} from "@/lib/city-event-popups";
import type { CityEventOccurrence, CityEventSnapshot } from "@/lib/city-event-service";

const NOW = "2026-12-07T10:00:00.000Z";

function event(overrides: Partial<CityEventOccurrence> = {}): CityEventOccurrence {
  return {
    occurrenceId: "occ-1",
    id: "market",
    title: "Town Market Day",
    description: "",
    locationSlug: "town-market",
    locationName: "Town market",
    landmarkId: "town-market",
    districtId: "centre",
    startsAt: "2026-12-07T12:00:00.000Z",
    endsAt: "2026-12-07T14:00:00.000Z",
    status: "upcoming",
    joined: false,
    ...overrides,
  };
}

function snapshot(events: CityEventOccurrence[], serverTime = NOW): CityEventSnapshot {
  return { serverTime, events };
}

describe("city event popups", () => {
  it("reminds the player once that an event is on today", () => {
    const first = planCityEventPopups(emptyCityEventStore(), snapshot([event()]));
    expect(first.popups.map((p) => p.kind)).toEqual(["today"]);
    const again = planCityEventPopups(first.store, snapshot([event()]));
    expect(again.popups).toEqual([]);
  });

  it("announces an event that is happening now", () => {
    const live = event({
      status: "active",
      startsAt: "2026-12-07T09:00:00.000Z",
    });
    const result = planCityEventPopups(emptyCityEventStore(), snapshot([live]));
    expect(result.popups.map((p) => p.kind)).toEqual(["live"]);
  });

  it("reports an ended event the player never joined, even after a reload", () => {
    const seen = planCityEventPopups(emptyCityEventStore(), snapshot([event()]));
    const storedAfterReload: CityEventPopupStore = JSON.parse(JSON.stringify(seen.store));
    const ended = "2026-12-07T15:00:00.000Z";
    const missed = planCityEventPopups(storedAfterReload, snapshot([], ended));
    expect(missed.popups.map((p) => p.kind)).toEqual(["missed"]);
    expect(missed.popups[0]?.title).toBe("Town Market Day");
  });

  it("does not report an event the player joined", () => {
    const seen = planCityEventPopups(emptyCityEventStore(), snapshot([event({ joined: true })]));
    const ended = planCityEventPopups(seen.store, snapshot([], "2026-12-07T15:00:00.000Z"));
    expect(ended.popups).toEqual([]);
  });

  it("ignores cancelled events and events on other days", () => {
    const cancelled = planCityEventPopups(
      emptyCityEventStore(),
      snapshot([event({ status: "cancelled" })]),
    );
    expect(cancelled.popups).toEqual([]);
    const tomorrow = planCityEventPopups(
      emptyCityEventStore(),
      snapshot([
        event({ startsAt: "2026-12-08T12:00:00.000Z", endsAt: "2026-12-08T14:00:00.000Z" }),
      ]),
    );
    expect(tomorrow.popups).toEqual([]);
  });
});
