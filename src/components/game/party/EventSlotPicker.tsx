import { useMemo, useState } from "react";
import {
  buildDaySlots,
  lagosHourLabel,
  lagosHourOf,
  lagosTimeRange,
  type SlotState,
} from "@/lib/party-slots";
import type { PartyEvent } from "@/lib/party-service";

type Venue = { opening_hour: number | null; closing_hour: number | null };

const STATE_HINT: Record<SlotState, string> = {
  open: "Open",
  booked: "Booked",
  passed: "Already passed",
  "too-late": "More than 24 hours away",
};

const DAY_TABS = [
  { offset: 0, label: "Today" },
  { offset: 1, label: "Tomorrow" },
] as const;

// Picks the start of a 3-hour party. Every start the database would accept is listed,
// and the ones that clash, have passed, or are too far off are shown but cannot be picked.
export function EventSlotPicker({
  venue,
  events,
  now,
  value,
  onChange,
}: {
  venue: Venue | null;
  events: PartyEvent[];
  now: Date;
  value: Date | null;
  onChange: (start: Date | null) => void;
}) {
  const [dayOffset, setDayOffset] = useState<0 | 1>(0);
  const slots = useMemo(
    () =>
      buildDaySlots({
        opening_hour: venue?.opening_hour ?? null,
        closing_hour: venue?.closing_hour ?? null,
        dayOffset,
        now,
        events,
      }),
    [venue, dayOffset, now, events],
  );

  if (!venue || venue.opening_hour == null || venue.closing_hour == null) {
    return (
      <p className="text-sm text-muted-foreground">
        This venue is not taking bookings yet. Pick another event centre.
      </p>
    );
  }

  const openCount = slots.filter((slot) => slot.state === "open").length;

  return (
    <div className="grid gap-3">
      <div role="group" aria-label="Day" className="grid grid-cols-2 gap-2">
        {DAY_TABS.map((day) => {
          const picked = dayOffset === day.offset;
          return (
            <button
              key={day.offset}
              type="button"
              aria-pressed={picked}
              className={`min-h-11 rounded-xl border px-3 font-semibold transition-colors ${
                picked
                  ? "border-ink bg-ink text-cream"
                  : "border-border bg-card text-foreground hover:border-primary"
              }`}
              onClick={() => {
                if (picked) return;
                setDayOffset(day.offset);
                onChange(null);
              }}
            >
              {day.label}
            </button>
          );
        })}
      </div>

      <div
        role="group"
        aria-label="Start time, Lagos time"
        className="grid grid-cols-3 gap-2 sm:grid-cols-4"
      >
        {slots.map((slot) => {
          const picked = value?.getTime() === slot.start.getTime();
          const unavailable = slot.state !== "open";
          const hour = lagosHourLabel(lagosHourOf(slot.start));
          return (
            <button
              key={slot.start.toISOString()}
              type="button"
              disabled={unavailable}
              aria-pressed={picked}
              aria-label={`${hour}, ${STATE_HINT[slot.state]}`}
              title={STATE_HINT[slot.state]}
              className={`min-h-11 rounded-xl border px-2 text-sm font-semibold tabular-nums transition-colors ${
                picked
                  ? "border-2 border-ink bg-cream text-ink"
                  : unavailable
                    ? "cursor-not-allowed border-dashed border-border bg-muted text-muted-foreground line-through"
                    : "border-border bg-card text-foreground hover:border-primary"
              }`}
              onClick={() => onChange(slot.start)}
            >
              {hour}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{openCount === 0 ? "No starts left on this day." : `${openCount} starts open`}</span>
        <span>Parties run 3 hours. Lagos time.</span>
      </div>

      {value && (
        <p
          className="rounded-xl bg-cream px-3 py-2 text-sm font-semibold text-ink"
          aria-live="polite"
        >
          Selected:{" "}
          {lagosTimeRange(
            value.toISOString(),
            new Date(value.getTime() + 3 * 3600_000).toISOString(),
          )}
        </p>
      )}
    </div>
  );
}
