import { Building2, ChevronDown, ChevronUp, Moon, Sun, Sunrise, Sunset, Zap } from "lucide-react";
import type { DayPhase } from "@/lib/world-simulation";
import { HomeTodayPanel } from "@/components/game/HomeTodayPanel";
import { useState } from "react";
import { LiveOsogboWeather } from "@/components/game/LiveOsogboWeather";
import { useWorldClock } from "@/hooks/use-world-clock";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { formatGameTime } from "@/lib/game-time";
import { dayPhaseAt, weatherForDay } from "@/lib/world-simulation";

const PHASE_ICON: Record<DayPhase, typeof Sun> = {
  sunrise: Sunrise,
  day: Sun,
  sunset: Sunset,
  night: Moon,
};
import { useDistrictPower } from "@/hooks/use-district-power";
import { useGameAudioEvents } from "@/hooks/use-game-audio-events";
import { useGameScreenAlerts } from "@/hooks/use-game-screen-alerts";

/** Home top row, left and centre: the city time pill and the today chevron with its panel. */
export function HomeTopLead() {
  const [todayOpen, setTodayOpen] = useState(false);
  const world = useWorldClock();
  const time = world.data ?? INITIAL_GAME_TIME;
  const PhaseIcon = PHASE_ICON[dayPhaseAt(time)];
  return (
    <>
      <div className="home-world-conditions">
        <PhaseIcon size={16} aria-hidden="true" />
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
      {todayOpen && <HomeTodayPanel onClose={() => setTodayOpen(false)} />}
    </>
  );
}

export function WorldEnvironment({
  immersive = false,
  showConditions = true,
}: {
  immersive?: boolean;
  /** Set to false where the screen's own top bar already shows the weather and clock. */
  showConditions?: boolean;
}) {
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

  // Where the screen has its own top bar, the strip only exists for outage or event messages.
  if (!showConditions && !outage) return null;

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
        ) : showConditions ? (
          <>
            <LiveOsogboWeather />
            {world.isError ? "City conditions unavailable" : "Connecting to the city clock…"}
          </>
        ) : null}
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
      {!immersive && showConditions && conditions}
      {outage && (
        <span className="world-condition world-outage">
          <Zap size={15} /> {power.districtName} power out · until {power.endsAt}
        </span>
      )}
    </div>
  );
}
