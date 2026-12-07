import { useEffect, useRef } from "react";
import { Building2, Zap } from "lucide-react";
import { LiveOsogboWeather } from "@/components/game/LiveOsogboWeather";
import { useWorldClock } from "@/hooks/use-world-clock";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { formatGameTime } from "@/lib/game-time";
import { dayPhaseAt, isPowerOutageAt, weatherForDay } from "@/lib/world-simulation";
import { toast } from "sonner";
import { useGameAudioEvents } from "@/hooks/use-game-audio-events";
import { useGameScreenAlerts } from "@/hooks/use-game-screen-alerts";
import { useCityEvents } from "@/hooks/use-city-events";
import { cityEventTransitions, type CityEventOccurrence } from "@/lib/city-event-service";

export function WorldEnvironment({ immersive = false }: { immersive?: boolean }) {
  useGameAudioEvents();
  useGameScreenAlerts();
  const world = useWorldClock();
  const time = world.data ?? INITIAL_GAME_TIME;
  const phase = dayPhaseAt(time);
  const weather = weatherForDay(time.day);
  const eventQuery = useCityEvents();
  const outage = isPowerOutageAt(time);
  const lastOutage = useRef<boolean | null>(null);
  const previousEvents = useRef<CityEventOccurrence[] | null>(null);

  useEffect(() => {
    if (!world.data) return;
    if (lastOutage.current !== null && outage !== lastOutage.current) {
      if (outage)
        toast.message(
          "A short power outage is affecting household lighting and powered appliances.",
        );
      if (!outage) toast.success("Power has returned to your home.");
    }
    lastOutage.current = outage;
  }, [outage, world.data]);

  useEffect(() => {
    if (!eventQuery.data || eventQuery.isError) return;
    const next = eventQuery.data.events;
    if (previousEvents.current) {
      const changes = cityEventTransitions(previousEvents.current, next);
      for (const event of changes.started)
        toast.message(`${event.title} is happening now in ${event.locationName}.`);
      for (const event of changes.ended) {
        const status = next.find((e) => e.occurrenceId === event.occurrenceId)?.status;
        toast.message(
          status === "cancelled"
            ? `${event.title} was cancelled due to heavy rain.`
            : status === "unavailable"
              ? `${event.title}'s venue is unavailable.`
              : `${event.title} has ended.`,
        );
      }
    }
    previousEvents.current = next;
  }, [eventQuery.data, eventQuery.isError]);

  const conditions = (
    <>
      <LiveOsogboWeather compact={immersive} />
      <span className="world-clock-label">
        {immersive && <Building2 size={22} aria-hidden="true" />}
        CITY · {formatGameTime(time)}
      </span>
    </>
  );

  if (!world.data)
    return (
      <div className="world-environment" role="status">
        {immersive ? (
          <div className="home-world-conditions">
            <LiveOsogboWeather compact />
            <span className="world-clock-label">
              {world.isError ? "City clock unavailable" : "Connecting…"}
            </span>
          </div>
        ) : (
          <>
            <LiveOsogboWeather />
            {world.isError ? "City conditions unavailable" : "Connecting to the city clock…"}
          </>
        )}
        {world.isError && (
          <button type="button" onClick={() => void world.refetch()}>
            Retry
          </button>
        )}
      </div>
    );

  return (
    <div
      className="world-environment"
      data-world-phase={phase}
      data-world-weather={weather}
      aria-label="Current world conditions"
    >
      {immersive ? <div className="home-world-conditions">{conditions}</div> : conditions}
      {outage && (
        <span className="world-condition world-outage">
          <Zap size={15} /> Home power outage · until 8 PM
        </span>
      )}
    </div>
  );
}
