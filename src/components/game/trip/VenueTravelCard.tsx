import { useState } from "react";
import { TRAVEL_MODE_DETAILS, estimateTrip, type TravelMode } from "@/lib/transport-service";

export type TravelDestination = {
  id: string;
  name: string;
  /** Base fare and minutes from the location row. The mode factor is applied per mode. */
  travelFare: number;
  travelMinutes: number;
};

/**
 * Destination and transport picker. It shows the game estimate for each mode; the server sets
 * the real fare when the trip is booked, so the estimate is only a preview.
 */
export function VenueTravelCard({
  destinations,
  modes,
  disabled = false,
  onGo,
}: {
  destinations: readonly TravelDestination[];
  modes: readonly TravelMode[];
  disabled?: boolean;
  onGo: (destinationId: string, mode: TravelMode) => void;
}) {
  const [destinationId, setDestinationId] = useState<string | null>(destinations[0]?.id ?? null);
  const [mode, setMode] = useState<TravelMode | null>(modes[0] ?? null);
  const destination = destinations.find((item) => item.id === destinationId) ?? null;
  const chosenMode = mode && modes.includes(mode) ? mode : (modes[0] ?? null);

  if (destinations.length === 0) {
    return <p className="p-3 text-sm">No destinations are open right now.</p>;
  }

  return (
    <section aria-label="Plan a trip" className="space-y-3 p-3">
      <div role="radiogroup" aria-label="Destination" className="flex flex-wrap gap-2">
        {destinations.map((item) => (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={item.id === destinationId}
            onClick={() => setDestinationId(item.id)}
            className="rounded-full border px-3 py-1 text-sm"
          >
            {item.name}
          </button>
        ))}
      </div>
      <div role="radiogroup" aria-label="Transport" className="flex flex-wrap gap-2">
        {modes.map((item) => {
          const estimate = destination
            ? estimateTrip(item, destination.travelFare, destination.travelMinutes)
            : null;
          return (
            <button
              key={item}
              type="button"
              role="radio"
              aria-checked={item === chosenMode}
              onClick={() => setMode(item)}
              className="rounded-lg border px-3 py-2 text-left text-sm"
            >
              <span className="block font-medium">{TRAVEL_MODE_DETAILS[item].label}</span>
              {estimate && (
                <span className="block text-xs">
                  ₦{estimate.fare.toLocaleString("en-NG")} · {estimate.minutes} min
                </span>
              )}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        disabled={disabled || !destination || !chosenMode}
        onClick={() => destination && chosenMode && onGo(destination.id, chosenMode)}
        className="w-full rounded-full bg-foreground px-4 py-2 text-sm text-background disabled:opacity-50"
      >
        Go
      </button>
    </section>
  );
}

/** Shown while a trip plays. Skip ends the trip at once and goes to the destination. */
export function TripSkipButton({ onSkip }: { onSkip: () => void }) {
  return (
    <button
      type="button"
      onClick={onSkip}
      className="rounded-full border bg-background px-4 py-2 text-sm"
    >
      Skip trip
    </button>
  );
}
