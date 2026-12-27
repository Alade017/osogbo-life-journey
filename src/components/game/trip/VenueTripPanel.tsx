import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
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

/**
 * Travel from the venue to any other active location. Booking goes through the server; the trip
 * then plays full screen with a skip button, and arrival opens the destination's venue page.
 */
export function VenueTripPanel({
  currentSlug,
  modes,
  renderCharacter,
}: {
  currentSlug: string;
  modes: readonly TravelMode[];
  renderCharacter: (pose: CharacterPose) => ReactNode;
}) {
  const navigate = useNavigate();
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

  const playing = state.phase !== "idle" && state.phase !== "done";

  return (
    <>
      <VenueTravelCard
        destinations={destinations}
        modes={modes}
        disabled={playing || state.phase === "booking"}
        onGo={(destinationId, mode) => void start(destinationId, mode)}
      />
      {state.phase !== "idle" &&
        state.phase !== "done" &&
        // Portalled to the body so the full-screen trip is not clipped or positioned by the venue.
        createPortal(
          <div
            role="dialog"
            aria-label="Trip in progress"
            className="fixed inset-0 z-50 flex flex-col bg-background"
          >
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
