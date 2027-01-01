import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Car, ChevronDown, ChevronUp } from "lucide-react";
import { q } from "@/lib/game";
import type { TravelMode } from "@/lib/transport-service";
import { useVenueTrip } from "@/hooks/use-venue-trip";
import { VenueTravelCard, TripSkipButton, type TravelDestination } from "./VenueTravelCard";
import { TripRouteScene } from "./TripRouteScene";

type CharacterPose = {
  position: [number, number, number];
  yaw: number;
  animation: "walk" | "idle";
  running: boolean;
};

/** m:ss for the time left on the drive. */
function formatRemaining(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * Bottom travel bar for a venue, styled after the venue bar in the reference: venue name, district
 * and a travel pill, with an expand control for destinations and modes. Booking goes through the
 * server; the trip then plays full screen with a route banner and a Get out (skip) button.
 */
export function VenueTripPanel({
  currentSlug,
  venueName,
  district,
  modes,
  renderCharacter,
}: {
  currentSlug: string;
  venueName: string;
  district: string;
  modes: readonly TravelMode[];
  renderCharacter: (pose: CharacterPose) => ReactNode;
}) {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);
  const { data: locations = [] } = useQuery(q.locations());
  const { state, start, skip } = useVenueTrip({
    onArrive: (locationId) => {
      const destination = locations.find((item) => item.id === locationId);
      if (destination) void navigate({ to: "/location/$slug", params: { slug: destination.slug } });
    },
  });

  const destinations: TravelDestination[] = locations
    .filter((item) => item.slug !== currentSlug)
    .map((item) => ({
      id: item.id,
      name: item.name,
      travelFare: Number(item.travel_fare),
      travelMinutes: Number(item.travel_minutes),
    }));
  const destinationName =
    locations.find((item) => item.id === state.destinationId)?.name ?? "your destination";

  const tripActive = state.phase !== "idle" && state.phase !== "done";
  const remaining = Math.max(0, Math.ceil(state.driveSeconds - state.elapsed));

  return (
    <>
      <section
        aria-label="Venue travel"
        className="rounded-2xl border border-edge bg-card px-3 pb-3 pt-2 shadow-sm"
      >
        <div
          className="mx-auto mb-2 h-1 w-10 rounded-full bg-muted-foreground/40"
          aria-hidden="true"
        />
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{venueName}</p>
            <p className="truncate text-xs text-muted-foreground">{district}</p>
          </div>
          <button
            type="button"
            disabled={tripActive}
            aria-expanded={expanded}
            onClick={() => setExpanded((open) => !open)}
            className="inline-flex items-center gap-2 rounded-full bg-foreground px-4 py-2 text-sm text-background disabled:opacity-50"
          >
            <Car size={16} aria-hidden="true" />
            Travel
          </button>
          <button
            type="button"
            aria-label={expanded ? "Hide travel options" : "Show travel options"}
            disabled={tripActive}
            onClick={() => setExpanded((open) => !open)}
            className="rounded-full border border-edge p-2 disabled:opacity-50"
          >
            {expanded ? (
              <ChevronDown size={18} aria-hidden="true" />
            ) : (
              <ChevronUp size={18} aria-hidden="true" />
            )}
          </button>
        </div>
        {expanded && !tripActive && (
          <div className="mt-2 border-t border-edge pt-2">
            <VenueTravelCard
              destinations={destinations}
              modes={modes}
              onGo={(destinationId, mode) => {
                setExpanded(false);
                void start(destinationId, mode);
              }}
            />
          </div>
        )}
      </section>
      {tripActive &&
        // Portalled to the body so the full-screen trip is not clipped or positioned by the venue.
        createPortal(
          <div
            role="dialog"
            aria-label="Trip in progress"
            className="fixed inset-0 z-50 flex flex-col bg-background"
          >
            {state.phase !== "booking" && (
              <div
                role="status"
                className="flex items-center justify-between gap-3 bg-emerald-700 px-4 py-3 text-sm text-white"
              >
                <span className="min-w-0 truncate">
                  Continue to {destinationName} · {formatRemaining(remaining)} left
                </span>
              </div>
            )}
            <div className="flex justify-end p-3">
              {state.phase !== "booking" && <TripSkipButton onSkip={skip} />}
            </div>
            <div className="relative min-h-0 flex-1">
              <TripRouteScene state={state} renderCharacter={renderCharacter} />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
