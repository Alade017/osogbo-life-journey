import { lagosDayStart } from "@/lib/daily-finance";
import type { CityEventOccurrence, CityEventSnapshot } from "@/lib/city-event-service";

/** today: a reminder that the event is on today. live: it has started. missed: it ended without the player joining. */
export type CityEventPopupKind = "today" | "live" | "missed";

export type CityEventPopup = {
  key: string;
  kind: CityEventPopupKind;
  occurrenceId: string;
  title: string;
  locationName: string;
  locationSlug: string;
  startsAt: string;
  endsAt: string;
};

type Tracked = Omit<CityEventPopup, "key" | "kind"> & { joined: boolean };

/** Shown popups and events still being watched, kept per browser so a missed event survives a reload. */
export type CityEventPopupStore = {
  shown: Record<string, number>;
  tracked: Record<string, Tracked>;
};

const STORAGE_KEY = "osogbo:city-event-popups:v1";
const DAY_MS = 24 * 60 * 60_000;
const KEEP_SHOWN_MS = 3 * DAY_MS;

export function emptyCityEventStore(): CityEventPopupStore {
  return { shown: {}, tracked: {} };
}

export function readCityEventStore(): CityEventPopupStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyCityEventStore();
    const parsed = JSON.parse(raw) as Partial<CityEventPopupStore>;
    return { shown: parsed.shown ?? {}, tracked: parsed.tracked ?? {} };
  } catch {
    return emptyCityEventStore();
  }
}

export function writeCityEventStore(store: CityEventPopupStore) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Blocked storage only means a popup can repeat; the events still show.
  }
}

function fieldsOf(event: CityEventOccurrence): Omit<Tracked, "joined"> {
  return {
    occurrenceId: event.occurrenceId,
    title: event.title,
    locationName: event.locationName,
    locationSlug: event.locationSlug,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
  };
}

/** Works out which popups to show for this snapshot, and the store to save afterwards. */
export function planCityEventPopups(
  store: CityEventPopupStore,
  snapshot: CityEventSnapshot,
): { popups: CityEventPopup[]; store: CityEventPopupStore } {
  const now = Date.parse(snapshot.serverTime);
  const shown = { ...store.shown };
  const tracked = { ...store.tracked };
  const popups: CityEventPopup[] = [];

  const show = (kind: CityEventPopupKind, fields: Omit<Tracked, "joined">) => {
    const key = `${fields.occurrenceId}:${kind}`;
    if (shown[key] !== undefined) return;
    shown[key] = now;
    popups.push({ ...fields, key, kind });
  };

  // Events that have ended: a player who never joined them missed them.
  for (const [id, event] of Object.entries(tracked)) {
    if (Date.parse(event.endsAt) > now) continue;
    if (!event.joined) {
      const { joined: _joined, ...fields } = event;
      show("missed", fields);
    }
    delete tracked[id];
  }

  const dayStart = lagosDayStart(new Date(now)).getTime();
  for (const event of snapshot.events) {
    if (event.status === "cancelled" || event.status === "unavailable") {
      delete tracked[event.occurrenceId];
      continue;
    }
    tracked[event.occurrenceId] = { ...fieldsOf(event), joined: event.joined };
    if (event.status === "active") {
      show("live", fieldsOf(event));
    } else {
      const start = Date.parse(event.startsAt);
      if (start >= dayStart && start < dayStart + DAY_MS) show("today", fieldsOf(event));
    }
  }

  for (const key of Object.keys(shown)) {
    if (shown[key]! < now - KEEP_SHOWN_MS) delete shown[key];
  }
  return { popups, store: { shown, tracked } };
}
