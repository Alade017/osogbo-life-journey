import { Building2, ChevronDown, ChevronUp, Clock, X, Zap } from "lucide-react";
import { useState } from "react";
import { LiveOsogboWeather } from "@/components/game/LiveOsogboWeather";
import { useWorldClock } from "@/hooks/use-world-clock";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { formatGameTime } from "@/lib/game-time";
import { dayPhaseAt, weatherForDay } from "@/lib/world-simulation";
import { useDistrictPower } from "@/hooks/use-district-power";
import { useGameAudioEvents } from "@/hooks/use-game-audio-events";
import { useGameScreenAlerts } from "@/hooks/use-game-screen-alerts";

/** Home top row, left and centre: the city time pill and the today chevron with its panel. */
export function HomeTopLead() {
  const [todayOpen, setTodayOpen] = useState(false);
  const world = useWorldClock();
  const time = world.data ?? INITIAL_GAME_TIME;
  return (
    <>
      <div className="home-world-conditions">
        <Clock size={16} aria-hidden="true" />
        <span className="world-clock-label">{formatGameTime(time)}</span>
      </div>
      <button
        type="button"
        className="home-today-toggle"
        aria-expanded={todayOpen}
        aria-label={todayOpen ? "Close today panel" : "Open today panel"}
        onClick={() => setTodayOpen((value) => !value)}
      >
        {todayOpen ? (
          <ChevronUp size={18} aria-hidden="true" />
        ) : (
          <ChevronDown size={18} aria-hidden="true" />
        )}
      </button>
      {todayOpen && (
        <section className="home-today-panel" aria-label="Today in Osogbo">
          <div className="home-today-head">
            <span className="world-clock-label">
              <Building2 size={18} aria-hidden="true" />
              CITY · {formatGameTime(time)}
            </span>
            <button
              type="button"
              aria-label="Close today panel"
              onClick={() => setTodayOpen(false)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <LiveOsogboWeather />
        </section>
      )}
    </>
  );
}

export function WorldEnvironment({ immersive = false }: { immersive?: boolean }) {
  useGameAudioEvents();
  useGameScreenAlerts();
  const world = useWorldClock();
  const time = world.data ?? INITIAL_GAME_TIME;
  const phase = dayPhaseAt(time);
  const weather = weatherForDay(time.day);
  const power = useDistrictPower();
  const outage = power.outage;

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
      {!immersive && conditions}
      {outage && (
        <span className="world-condition world-outage">
          <Zap size={15} /> {power.districtName} power out · until {power.endsAt}
        </span>
      )}
    </div>
  );
}
