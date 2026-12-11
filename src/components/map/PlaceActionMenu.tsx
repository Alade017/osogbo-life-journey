import { mapActivityHours, type MapSchedule } from "@/lib/map-schedule";
import { useEffect, useRef, useState } from "react";
import { Check, Clock3, Coins, Heart } from "lucide-react";
import type { MapPlaceAction } from "@/components/map/map-types";
import { formatMapNaira } from "@/components/map/map-ui-utils";
import { formatCountdown, formatGameMinutesWait } from "@/lib/time-policy";

export type PlaceActionResult = {
  action_id: string;
  message?: string;
  /** "started" for a timed activity that is still running; "complete" once its effects are applied. */
  status?: "started" | "running" | "complete" | "cancelled" | "none";
  balance?: number;
  happiness?: number;
  hunger?: number;
  game_time?: { hour: number; minute: number; day: number };
};

/** Picks a card icon from the activity's name, since activities do not carry one. */
function activityIcon(label: string): string {
  const text = label.toLowerCase();
  if (/chop|jollof|food|eat|meal|suya|rice|soup|kitchen/.test(text)) return "🍛";
  if (/drink|bar|beer|juice|tea|coffee/.test(text)) return "🍺";
  if (/work|job|shift|shop|sell|trade/.test(text)) return "💼";
  if (/court|legal|judge|case/.test(text)) return "⚖️";
  if (/party|dance|music|fun|game|play/.test(text)) return "🎉";
  if (/gym|sport|run|exercise|swim/.test(text)) return "🏃";
  return "✨";
}

/** A timed venue activity that is running for this player. */
export type PlaceTimer = {
  landmark_id: string;
  action_id: string;
  label: string;
  ends_at: string;
};

function TimedActivityBanner({
  timer,
  onCancel,
  cancelPending,
}: {
  timer: PlaceTimer;
  onCancel: () => void;
  cancelPending: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const remaining = Math.max(0, Math.ceil((Date.parse(timer.ends_at) - now) / 1000));
  return (
    <div className="place-action-timer" role="status">
      <span>
        {timer.label} · {formatCountdown(remaining)} left
      </span>
      <button type="button" disabled={cancelPending} onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}

export function PlaceActionMenu({
  schedule,
  refreshingSchedule,
  onRefreshSchedule,
  actions,
  offline,
  pending,
  isHere = true,
  result,
  onRun,
  landmarkId,
  timer = null,
  onCancelTimer,
  cancelTimerPending = false,
}: {
  schedule?: MapSchedule | undefined;
  refreshingSchedule: boolean;
  onRefreshSchedule: () => void;
  actions: MapPlaceAction[];
  offline: boolean;
  pending: boolean;
  isHere?: boolean;
  result?: PlaceActionResult | null | undefined;
  onRun: (actionId: string) => void;
  landmarkId?: string;
  timer?: PlaceTimer | null;
  onCancelTimer?: (() => void) | undefined;
  cancelTimerPending?: boolean;
}) {
  const [selectedId, setSelected] = useState<string | null>(null);
  const selected = actions.find((a) => a.id === selectedId);
  const selectedSchedule = schedule?.actions.find((a) => a.id === selectedId);
  const confirmRef = useRef<HTMLDivElement>(null);
  // The confirm panel sits below the list, so bring it into view when an activity is picked.
  useEffect(() => {
    const element = confirmRef.current;
    if (element && typeof element.scrollIntoView === "function")
      element.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId]);
  if (!actions.length) return null;
  const timerHere = timer && timer.landmark_id === landmarkId ? timer : null;
  return (
    <section className="place-action-menu" aria-label="Activities at this place">
      <div className="place-action-heading">
        <h3>Things to do here</h3>
        <small>{actions.length} activities</small>
      </div>
      {timerHere && onCancelTimer && (
        <TimedActivityBanner
          timer={timerHere}
          onCancel={onCancelTimer}
          cancelPending={cancelTimerPending}
        />
      )}
      {timer && !timerHere && (
        <p className="place-action-hint">Finish or cancel your running activity first.</p>
      )}
      {schedule ? (
        <p className="place-action-schedule" role="status">
          Shared Lagos time · Day {schedule.clock.day} ·{" "}
          {String(schedule.clock.hour).padStart(2, "0")}:
          {String(schedule.clock.minute).padStart(2, "0")}
        </p>
      ) : (
        <div className="place-action-schedule" role="status">
          <span>Activity hours are unverified. Refresh before starting one.</span>
          <button
            type="button"
            disabled={offline || refreshingSchedule}
            onClick={onRefreshSchedule}
          >
            {offline
              ? "Reconnect to refresh"
              : refreshingSchedule
                ? "Refreshing…"
                : "Refresh hours"}
          </button>
        </div>
      )}
      {!isHere && <p className="place-action-hint">Travel here to use these activities.</p>}
      <ul className="map-sheet-list">
        {actions.map((action) => {
          const hours = schedule?.actions.find((a) => a.id === action.id);
          const money = action.money_minor;
          const text =
            money.min === 0 && money.max === 0
              ? "No cost"
              : money.min < 0
                ? `Earn ${formatMapNaira(Math.abs(money.max))}–${formatMapNaira(Math.abs(money.min))}`
                : `Costs ${formatMapNaira(money.min)}–${formatMapNaira(money.max)}`;
          const hourLabel =
            hours?.open === true
              ? "Within hours"
              : hours?.open === false
                ? "Outside hours"
                : "Hours unverified";
          const priceLabel =
            money.min === 0 && money.max === 0
              ? "Free"
              : money.min < 0
                ? `+${formatMapNaira(Math.abs(money.max))}`
                : money.min === money.max
                  ? formatMapNaira(money.min)
                  : `${formatMapNaira(money.min)}–${formatMapNaira(money.max)}`;
          const hunger = action.needs_effects?.hunger_satisfaction ?? 0;
          return (
            <li key={action.id}>
              <button
                type="button"
                className="place-action-option activity-card"
                aria-pressed={selected?.id === action.id}
                onClick={() => setSelected(action.id)}
              >
                <span className="activity-card-top">
                  <span className="activity-card-icon" aria-hidden="true">
                    {activityIcon(action.label)}
                  </span>
                  <span className="activity-card-time">
                    <Clock3 size={12} aria-hidden="true" />
                    {formatGameMinutesWait(action.time_cost_minutes)}
                  </span>
                </span>
                <span className="activity-card-price">{priceLabel}</span>
                <span className="activity-card-title">
                  {action.label}
                  {action.verify && <small> · Proposed</small>}
                </span>
                <small className="activity-card-hours">{hourLabel}</small>
                <span className="activity-card-effects">
                  <em>
                    Mood {action.mood_effect > 0 ? "+" : ""}
                    {action.mood_effect}
                  </em>
                  {hunger > 0 && <em>Hunger +{hunger}</em>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {selected && (
        <div
          ref={confirmRef}
          className="place-action-confirm"
          role="group"
          aria-label={`Confirm ${selected.label}`}
        >
          <strong>{selected.label}</strong>
          <p>{selected.description}</p>
          <p>
            <Clock3 size={15} /> {formatGameMinutesWait(selected.time_cost_minutes)}
          </p>
          <p>
            <Coins size={15} />{" "}
            {selected.money_minor.min === 0 && selected.money_minor.max === 0
              ? "No cost"
              : selected.money_minor.min < 0
                ? `Earn ${formatMapNaira(Math.abs(selected.money_minor.max))}–${formatMapNaira(Math.abs(selected.money_minor.min))}`
                : `Costs ${formatMapNaira(selected.money_minor.min)}–${formatMapNaira(selected.money_minor.max)}`}
          </p>
          <p>
            <Heart size={15} /> Mood effect: {selected.mood_effect > 0 ? "+" : ""}
            {selected.mood_effect}
          </p>
          {(selected.needs_effects?.hunger_satisfaction ?? 0) > 0 && (
            <p>Hunger satisfaction: +{selected.needs_effects!.hunger_satisfaction}</p>
          )}
          <small>{selected.requirement}</small>
          {(selected.cooldown_game_minutes ?? 0) > 0 && (
            <small>Repeat cooldown: {formatGameMinutesWait(selected.cooldown_game_minutes)}</small>
          )}
          <div className="place-action-buttons">
            <button type="button" onClick={() => setSelected(null)}>
              Cancel
            </button>
            <button
              type="button"
              disabled={offline || pending || !isHere || !!timer || selectedSchedule?.open !== true}
              onClick={() => onRun(selected.id)}
            >
              {offline
                ? "Reconnect to continue"
                : !isHere
                  ? "Travel here first"
                  : timer
                    ? "Finish current activity first"
                    : pending
                      ? "Working…"
                      : selectedSchedule?.open === false
                        ? "Outside activity hours"
                        : selectedSchedule?.open !== true
                          ? "Verify schedule first"
                          : "Do activity"}
            </button>
          </div>
        </div>
      )}
      {result && result.status !== "started" && result.message && (
        <p role="status" className="place-action-result">
          <Check size={16} /> {result.message}
        </p>
      )}
    </section>
  );
}
