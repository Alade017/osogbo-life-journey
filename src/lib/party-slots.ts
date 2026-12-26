// Event-centre start times, worked out in Lagos time: the same clock the database
// checks bookings against. Pure helpers so the grid and its tests agree.
import { EVENT_MAX_LEAD_HOURS, DEFAULT_EVENT_HOURS } from "@/lib/party-mood";

// Lagos is UTC+1 all year, so a fixed offset is exact.
const LAGOS_UTC_OFFSET_HOURS = 1;
const HOUR_MS = 3600_000;

export type SlotState = "open" | "booked" | "passed" | "too-late";

export type PartySlot = {
  start: Date;
  end: Date;
  state: SlotState;
};

type LagosDate = { year: number; month: number; day: number };

/** The Lagos calendar date for an instant, moved forward by whole days. */
export function lagosDate(instant: Date, dayOffset = 0): LagosDate {
  const shifted = new Date(instant.getTime() + LAGOS_UTC_OFFSET_HOURS * HOUR_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate() + dayOffset,
  };
}

/** The instant at a whole Lagos hour on a Lagos date. Date.UTC carries overflowing days. */
export function lagosInstant(date: LagosDate, hour: number): Date {
  return new Date(Date.UTC(date.year, date.month, date.day, hour - LAGOS_UTC_OFFSET_HOURS));
}

export function lagosHourLabel(hour: number): string {
  return `${String(hour % 24).padStart(2, "0")}:00`;
}

/**
 * Every whole-hour start that a 3-hour party could take at this venue today or tomorrow (Lagos).
 * Each one says whether it can be picked: open, already booked, passed, or beyond the 24-hour lead.
 * A venue with no booking hours has no slots.
 */
export function buildDaySlots(input: {
  opening_hour: number | null;
  closing_hour: number | null;
  dayOffset: number;
  now: Date;
  events: Array<{ starts_at: string; ends_at: string; status: string }>;
}): PartySlot[] {
  const { opening_hour: open, closing_hour: close } = input;
  if (open == null || close == null) return [];

  const day = lagosDate(input.now, input.dayOffset);
  const nowMs = input.now.getTime();
  const leadEndMs = nowMs + EVENT_MAX_LEAD_HOURS * HOUR_MS;
  const bookings = input.events
    .filter((event) => event.status === "scheduled")
    .map((event) => [Date.parse(event.starts_at), Date.parse(event.ends_at)] as const);

  const slots: PartySlot[] = [];
  for (let hour = open; hour + DEFAULT_EVENT_HOURS <= close; hour += 1) {
    const start = lagosInstant(day, hour);
    const startMs = start.getTime();
    const end = new Date(startMs + DEFAULT_EVENT_HOURS * HOUR_MS);
    const endMs = end.getTime();

    let state: SlotState = "open";
    if (startMs <= nowMs) state = "passed";
    else if (startMs > leadEndMs) state = "too-late";
    else if (
      bookings.some(([bookedStart, bookedEnd]) => bookedStart < endMs && bookedEnd > startMs)
    )
      state = "booked";

    slots.push({ start, end, state });
  }
  return slots;
}

const LAGOS_TIME = "Africa/Lagos";

/** "Sat 14:00" in Lagos time, for event cards and slot buttons. */
export function lagosDayTime(iso: string): string {
  const date = new Date(iso);
  const weekday = date.toLocaleDateString("en-GB", { weekday: "short", timeZone: LAGOS_TIME });
  const time = date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: LAGOS_TIME,
  });
  return `${weekday} ${time}`;
}

/** "Sat 14:00–17:00" in Lagos time. */
export function lagosTimeRange(startsAt: string, endsAt: string): string {
  const end = new Date(endsAt).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: LAGOS_TIME,
  });
  return `${lagosDayTime(startsAt)}–${end}`;
}

/** The Lagos hour (0-23) of an instant. */
export function lagosHourOf(instant: Date): number {
  return (instant.getUTCHours() + LAGOS_UTC_OFFSET_HOURS) % 24;
}
