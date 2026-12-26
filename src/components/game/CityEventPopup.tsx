import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useCityEvents } from "@/hooks/use-city-events";
import {
  planCityEventPopups,
  readCityEventStore,
  writeCityEventStore,
  type CityEventPopup,
} from "@/lib/city-event-popups";
import "@/components/game/city-event-popup.css";

const TIME = { timeZone: "Africa/Lagos", hour: "numeric", minute: "2-digit" } as const;

function timeWindow(popup: CityEventPopup) {
  const start = new Date(popup.startsAt).toLocaleTimeString("en-NG", TIME);
  const end = new Date(popup.endsAt).toLocaleTimeString("en-NG", TIME);
  return `${start} – ${end} (Lagos)`;
}

const COPY = {
  today: { chip: "Today", headline: "Event today" },
  live: { chip: "Live now", headline: "Happening now" },
  missed: { chip: "Missed", headline: "You missed it" },
} as const;

function EventTicket({ popup, onDone }: { popup: CityEventPopup; onDone: () => void }) {
  const copy = COPY[popup.kind];
  return (
    <div className="city-event-ticket" data-kind={popup.kind}>
      <div className="city-event-stub">
        <span className="city-event-chip">{copy.chip}</span>
        <DialogTitle className="city-event-headline">{copy.headline}</DialogTitle>
      </div>
      <div className="city-event-body">
        <h3 className="city-event-title">{popup.title}</h3>
        <DialogDescription className="city-event-meta">
          {popup.locationName} · {timeWindow(popup)}
        </DialogDescription>
        {popup.kind === "missed" && (
          <p className="city-event-note">
            Join the next one at {popup.locationName} to be part of it.
          </p>
        )}
        <div className="city-event-actions">
          {popup.kind === "missed" ? (
            <button type="button" className="city-event-primary" onClick={onDone}>
              Okay
            </button>
          ) : (
            <>
              <Link
                to="/location/$slug"
                params={{ slug: popup.locationSlug }}
                className="city-event-primary"
                onClick={onDone}
              >
                {popup.kind === "live" ? "Join now" : "Get directions"}
              </Link>
              <button type="button" className="city-event-secondary" onClick={onDone}>
                Later
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Reminds the player of today's town event, announces live ones, and reports missed ones. */
export function CityEventPopup() {
  const events = useCityEvents();
  const [queue, setQueue] = useState<CityEventPopup[]>([]);
  useEffect(() => {
    if (!events.data) return;
    const { popups, store } = planCityEventPopups(readCityEventStore(), events.data);
    writeCityEventStore(store);
    if (popups.length) setQueue((current) => [...current, ...popups]);
  }, [events.data]);
  const current = queue[0];
  const dismiss = () => setQueue((items) => items.slice(1));
  return (
    <Dialog open={!!current} onOpenChange={(open) => !open && dismiss()}>
      <DialogContent className="city-event-dialog" aria-describedby={undefined}>
        {current && <EventTicket key={current.key} popup={current} onDone={dismiss} />}
      </DialogContent>
    </Dialog>
  );
}
