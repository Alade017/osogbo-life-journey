import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { q } from "@/lib/game";
import { PartyInvitations } from "@/components/game/PartyInvitations";
import { pageMeta } from "@/lib/seo";
import { EmptyState, PageHeader } from "@/components/game/ui";
import { PartyHostResults } from "@/components/game/PartyHostResults";
import { PartyEventCard } from "@/components/game/party/PartyEventCard";
import { PartyHostForm } from "@/components/game/party/PartyHostForm";
import { PartyMoodBar } from "@/components/game/party/PartyMoodBar";
import { PartyTabs, type PartyTab } from "@/components/game/party/PartyTabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getPartyMood,
  listPartyEvents,
  listPartyVenues,
  type PartyVenue,
} from "@/lib/party-service";
import { eventWindow, PARTY_MOOD_START } from "@/lib/party-mood";

export const Route = createFileRoute("/_authenticated/_game/party")({
  head: () => pageMeta("Party", "Host events, send invitations and join the party."),
  validateSearch: (search: Record<string, unknown>): { tab?: PartyTab } => {
    const tab = search["tab"];
    return tab === "events" || tab === "invitations" ? { tab } : {};
  },
  component: PartyPage,
});

function PartyPage() {
  const search = Route.useSearch();
  return <PartyExperience initialTab={search.tab ?? "events"} />;
}

// Shows the layout straight away; the data fills in when it arrives.
function PartySkeleton() {
  return (
    <div className="grid gap-5" role="status" aria-label="Loading the party">
      <div className="game-panel grid gap-2 p-4">
        <Skeleton className="h-5 w-1/3" />
        <Skeleton className="h-2 w-full" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-11 flex-1" />
        <Skeleton className="h-11 flex-1" />
      </div>
      <div className="game-panel grid gap-3 p-4">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    </div>
  );
}

export function PartyExperience({
  initialTab = "events",
  compact = false,
}: {
  initialTab?: PartyTab;
  compact?: boolean;
}) {
  const [tab, setTab] = useState<PartyTab>(initialTab);
  const { data: character, isLoading: characterLoading } = useQuery(q.character());
  const characterId = character?.id ?? null;

  const venues = useQuery({ queryKey: ["partyVenues"], queryFn: listPartyVenues });
  const mood = useQuery({
    queryKey: ["partyMood", characterId],
    queryFn: () => getPartyMood(characterId!),
    enabled: Boolean(characterId),
  });

  if (characterLoading) return <PartySkeleton />;
  if (!character)
    return <EmptyState title="No character yet" body="Create a character to join the party." />;

  const partyError = [venues.error, mood.error].find(Boolean);

  return (
    <div className={compact ? "phone-party-body" : "grid gap-5 pb-28"}>
      {!compact && (
        <PageHeader
          title="Party"
          subtitle="Host events and join invitations in town."
          eyebrow="Nightlife"
        />
      )}
      {partyError && (
        <div className="game-panel grid gap-2 p-4" role="alert">
          <p>Party information could not load: {partyError.message}</p>
          <button
            type="button"
            className="min-h-11 justify-self-start rounded-full border border-border px-4 font-semibold"
            onClick={() => {
              void Promise.all([venues.refetch(), mood.refetch()]);
            }}
          >
            Retry
          </button>
        </div>
      )}

      <PartyMoodBar score={mood.data?.score ?? PARTY_MOOD_START} compact={compact} />

      <PartyTabs value={tab} onChange={setTab} compact={compact} />

      {tab === "events" && (
        <div className="grid gap-5">
          <PartyHostResults key={character.user_id} userId={character.user_id} />
          <EventsTab
            accountId={character.user_id}
            locationId={character.current_location_id}
            characterId={characterId}
            venues={venues.data ?? []}
          />
        </div>
      )}
      {tab === "invitations" && (
        <PartyInvitations key={character.user_id} accountId={character.user_id} />
      )}
    </div>
  );
}

function EventsTab({
  accountId,
  locationId,
  characterId,
  venues,
}: {
  accountId: string;
  locationId: string | null;
  characterId: string | null;
  venues: PartyVenue[];
}) {
  const events = useQuery({ queryKey: ["partyEvents"], queryFn: listPartyEvents });
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => setNow(new Date());
    const timer = window.setInterval(update, 15_000);
    window.addEventListener("focus", update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);

  const visibleEvents = useMemo(
    () =>
      (events.data ?? []).filter((event) => {
        const phase = eventWindow(event, now);
        return phase === "scheduled" || phase === "live";
      }),
    [events.data, now],
  );
  const eventCentres = venues.filter((venue) => venue.venue_kind === "event_center");
  const venueNames = useMemo(
    () => new Map(venues.map((venue) => [venue.location_id, venue.name])),
    [venues],
  );

  if (events.isLoading) return <PartySkeleton />;
  if (events.isError)
    return (
      <div className="game-panel grid gap-2 p-4" role="alert">
        <p>Events could not load: {events.error.message}</p>
        <button
          type="button"
          className="min-h-11 justify-self-start rounded-full border border-border px-4 font-semibold"
          onClick={() => void events.refetch()}
        >
          Retry
        </button>
      </div>
    );

  return (
    <div className="grid gap-5">
      {eventCentres.length > 0 ? (
        <PartyHostForm
          venues={eventCentres}
          defaultLocationId={locationId}
          events={events.data ?? []}
          now={now}
        />
      ) : (
        <p className="text-sm text-muted-foreground">No event centers are open to host at yet.</p>
      )}

      <section className="grid gap-3" aria-label="Upcoming and live events">
        <h2 className="font-display text-lg font-semibold text-ink">Events in town</h2>
        {visibleEvents.length === 0 && (
          <EmptyState title="No events yet" body="Scheduled and live events show up here." />
        )}
        {visibleEvents.map((event) => (
          <PartyEventCard
            key={event.id}
            event={event}
            phase={eventWindow(event, now) === "live" ? "live" : "scheduled"}
            venueName={venueNames.get(event.location_id) ?? null}
            accountId={accountId}
            isHost={event.host_character_id === characterId}
          />
        ))}
      </section>
    </div>
  );
}
