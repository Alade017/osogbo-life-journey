import { HostPartyInvitations } from "@/components/game/PartyInvitations";
import { PARTY_EVENT_TYPES, type PartyEvent } from "@/lib/party-service";
import { lagosDayTime, lagosTimeRange } from "@/lib/party-slots";

export type EventPhase = "scheduled" | "live";

// One party in the Events list: what it is, where, when, and (for the host) its guest list.
export function PartyEventCard({
  event,
  phase,
  venueName,
  accountId,
  isHost,
}: {
  event: PartyEvent;
  phase: EventPhase;
  venueName: string | null;
  accountId: string;
  isHost: boolean;
}) {
  const typeLabel =
    PARTY_EVENT_TYPES.find((type) => type.id === event.event_type)?.label ?? "Party";
  const live = phase === "live";

  return (
    <article className="game-panel grid gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="grid gap-0.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-royal">{typeLabel}</p>
          <h2 className="font-display text-lg font-semibold text-ink">{event.title}</h2>
        </div>
        {live ? (
          <span className="rounded-pill bg-royal px-3 py-1 text-xs font-bold uppercase tracking-wide text-primary-foreground">
            Live
          </span>
        ) : (
          <span className="rounded-pill border border-border px-3 py-1 text-xs font-semibold text-muted-foreground">
            Starts {lagosDayTime(event.starts_at)}
          </span>
        )}
      </div>

      <dl className="grid gap-1 text-sm text-muted-foreground">
        {venueName && (
          <div className="flex gap-2">
            <dt className="sr-only">Venue</dt>
            <dd>{venueName}</dd>
          </div>
        )}
        <div className="flex gap-2">
          <dt className="sr-only">Time</dt>
          <dd>{lagosTimeRange(event.starts_at, event.ends_at)} Lagos time</dd>
        </div>
        {event.aso_ebi_colour && (
          <div className="flex items-center gap-2">
            <dt className="sr-only">Aso Ebi</dt>
            <dd className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-3.5 w-3.5 rounded-full border border-border"
                style={{ backgroundColor: "#2F6B4F" }}
              />
              Aso Ebi: {event.aso_ebi_colour}
            </dd>
          </div>
        )}
      </dl>

      {isHost && <HostPartyInvitations accountId={accountId} eventId={event.id} />}
    </article>
  );
}
