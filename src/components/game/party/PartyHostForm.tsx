import { useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { PaletteSelect } from "@/components/ui/palette-select";
import {
  newPartyRequestId,
  partyRpc,
  PARTY_EVENT_TYPES,
  type HostRequirementInput,
  type PartyEvent,
  type PartyEventType,
  type PartyVenue,
} from "@/lib/party-service";
import { DEFAULT_EVENT_HOURS, validEventStart } from "@/lib/party-mood";
import { lagosHourLabel } from "@/lib/party-slots";
import { EventSlotPicker } from "./EventSlotPicker";

// The database needs at least one requirement. Every event sends this default; no UI for it.
const DEFAULT_REQUIREMENTS: HostRequirementInput[] = [
  { kind: "guest", item_or_role: "friends", quantity: 2 },
];

function useHostMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: partyRpc.hostEvent,
    onSuccess: () => toast.success("Your event is scheduled."),
    onError: (error: Error) => toast.error(error.message),
    onSettled: () => qc.invalidateQueries(),
  });
}

function Section({
  step,
  title,
  done,
  children,
}: {
  step: number;
  title: string;
  done: boolean;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-3 border-t border-border pt-4 first:border-t-0 first:pt-0">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
        <span
          aria-hidden="true"
          className={`grid h-6 w-6 place-items-center rounded-full text-xs font-bold ${
            done ? "bg-royal text-primary-foreground" : "border border-border text-muted-foreground"
          }`}
        >
          {done ? <Check className="h-3.5 w-3.5" /> : step}
        </span>
        {title}
        <span className="sr-only">{done ? " (done)" : " (still needed)"}</span>
      </h3>
      {children}
    </section>
  );
}

export function PartyHostForm({
  venues,
  defaultLocationId,
  events,
  now,
}: {
  venues: PartyVenue[];
  defaultLocationId: string | null;
  events: PartyEvent[];
  now: Date;
}) {
  const host = useHostMutation();
  const [locationId, setLocationId] = useState(
    venues.find((v) => v.location_id === defaultLocationId)?.location_id ??
      venues[0]?.location_id ??
      "",
  );
  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState<PartyEventType>("owambe_party");
  const [asoEbiColour, setAsoEbiColour] = useState("");
  const [start, setStart] = useState<Date | null>(null);

  const venue = venues.find((v) => v.location_id === locationId) ?? null;
  const takesBookings = venue?.opening_hour != null && venue?.closing_hour != null;
  const titleDone = title.trim().length > 0;
  const asoDone = asoEbiColour.trim().length > 0;

  const missing = [
    !takesBookings && "an event centre that takes bookings",
    !titleDone && "a title",
    !asoDone && "an Aso Ebi colour",
    !start && "a start time",
  ].filter((item): item is string => Boolean(item));

  const reset = () => {
    setTitle("");
    setAsoEbiColour("");
    setStart(null);
  };

  const submit = () => {
    if (!start) return;
    const problem = validEventStart(start, new Date());
    if (problem) {
      toast.error(problem);
      return;
    }
    const end = new Date(start.getTime() + DEFAULT_EVENT_HOURS * 3600_000);
    host.mutate(
      {
        locationId,
        title: title.trim(),
        startsAt: start.toISOString(),
        requirements: DEFAULT_REQUIREMENTS,
        requestId: newPartyRequestId(),
        eventType,
        asoEbiColour: asoEbiColour.trim(),
        endsAt: end.toISOString(),
      },
      { onSuccess: reset },
    );
  };

  return (
    <form
      className="game-panel grid gap-5 p-4"
      aria-labelledby="host-event-heading"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="grid gap-1">
        <h2 id="host-event-heading" className="font-display text-lg font-semibold text-ink">
          Host an event
        </h2>
        <p className="text-sm text-muted-foreground">
          Bookings are 3 hours at the event centre, in Lagos time.
        </p>
      </div>

      <Section step={1} title="Venue" done={takesBookings}>
        <PaletteSelect
          value={locationId}
          onValueChange={(value) => {
            setLocationId(value);
            setStart(null);
          }}
          options={venues.map((item) => ({ value: item.location_id, label: item.name }))}
        />
        {venue?.opening_hour != null && venue.closing_hour != null && (
          <p className="text-xs text-muted-foreground">
            Open {lagosHourLabel(venue.opening_hour)}–
            {venue.closing_hour === 24 ? "midnight" : lagosHourLabel(venue.closing_hour)} every day
          </p>
        )}
      </Section>

      <Section step={2} title="What kind of party" done={titleDone}>
        <fieldset className="grid gap-2">
          <legend className="sr-only">Event type</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {PARTY_EVENT_TYPES.map((type) => {
              const picked = eventType === type.id;
              return (
                <label
                  key={type.id}
                  className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border px-3 transition-colors ${
                    picked ? "border-2 border-ink bg-card font-bold" : "border-border bg-card"
                  }`}
                >
                  <input
                    type="radio"
                    name="party-event-type"
                    value={type.id}
                    checked={picked}
                    onChange={() => setEventType(type.id)}
                    className="accent-ink"
                  />
                  {type.label}
                </label>
              );
            })}
          </div>
        </fieldset>
        <label className="grid gap-1 text-sm">
          <span className="font-semibold">Title</span>
          <input
            className="min-h-11 rounded-lg border border-border bg-card px-3"
            value={title}
            maxLength={60}
            placeholder="e.g. Ayo's naming ceremony"
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
      </Section>

      <Section step={3} title="Aso Ebi" done={asoDone}>
        <label className="grid gap-1 text-sm">
          <span className="text-xs text-muted-foreground">
            One cloth in one colour, the same for every guest.
          </span>
          <input
            className="min-h-11 rounded-lg border border-border bg-card px-3"
            value={asoEbiColour}
            maxLength={40}
            placeholder="e.g. Emerald green & gold"
            onChange={(e) => setAsoEbiColour(e.target.value)}
          />
        </label>
      </Section>

      <Section step={4} title="When it starts" done={Boolean(start)}>
        {takesBookings ? (
          <EventSlotPicker
            venue={venue}
            events={events}
            now={now}
            value={start}
            onChange={setStart}
          />
        ) : (
          <p className="text-sm text-muted-foreground">Pick an event centre that takes bookings.</p>
        )}
      </Section>

      <div className="grid gap-2 border-t border-border pt-4">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {missing.length > 0 ? `Still needed: ${missing.join(", ")}.` : "Ready to schedule."}
        </p>
        <button
          type="submit"
          className="min-h-11 rounded-full bg-primary px-4 font-semibold text-primary-foreground transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
          disabled={host.isPending || missing.length > 0}
        >
          {host.isPending ? "Scheduling…" : "Schedule event"}
        </button>
      </div>
    </form>
  );
}
