import { mapActivityHours, type MapSchedule } from "@/lib/map-schedule";
import { useState } from "react";
import { Check, Clock3, Coins, Heart } from "lucide-react";
import type { MapPlaceAction } from "@/components/map/map-types";
import { formatMapNaira } from "@/components/map/map-ui-utils";
import { formatGameMinutesCountdown } from "@/lib/time-policy";

export type PlaceActionResult = {
  action_id: string;
  message: string;
  balance: number;
  happiness: number;
  hunger?: number;
  game_time: { hour: number; minute: number; day: number };
};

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
}) {
  const [selectedId, setSelected] = useState<string | null>(null);
  const selected = actions.find((a) => a.id === selectedId);
  const selectedSchedule = schedule?.actions.find((a) => a.id === selectedId);
  if (!actions.length) return null;
  return (
    <section className="place-action-menu" aria-label="Activities at this place">
      <div className="place-action-heading">
        <h3>Things to do here</h3>
        <small>{actions.length} activities</small>
      </div>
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
          return (
            <li key={action.id}>
              <button
                type="button"
                className="place-action-option"
                aria-pressed={selected?.id === action.id}
                onClick={() => setSelected(action.id)}
              >
                <span>
                  {action.label}
                  {action.verify && <small> · Proposed activity</small>}
                </span>
                <small>
                  {hours ? mapActivityHours(hours.start, hours.end) : "Hours unverified"} ·{" "}
                  {hours?.open === true
                    ? "Within hours"
                    : hours?.open === false
                      ? "Outside hours"
                      : "Schedule unverified"}
                </small>
                <small>
                  {text} · {formatGameMinutesCountdown(action.time_cost_minutes)}
                </small>
              </button>
            </li>
          );
        })}
      </ul>
      {selected && (
        <div className="place-action-confirm" role="group" aria-label={`Confirm ${selected.label}`}>
          <strong>{selected.label}</strong>
          <p>{selected.description}</p>
          <p>
            <Clock3 size={15} /> {formatGameMinutesCountdown(selected.time_cost_minutes)}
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
            <small>
              Repeat cooldown: {formatGameMinutesCountdown(selected.cooldown_game_minutes)}
            </small>
          )}
          <div className="place-action-buttons">
            <button type="button" onClick={() => setSelected(null)}>
              Cancel
            </button>
            <button
              type="button"
              disabled={offline || pending || !isHere || selectedSchedule?.open !== true}
              onClick={() => onRun(selected.id)}
            >
              {offline
                ? "Reconnect to continue"
                : !isHere
                  ? "Travel here first"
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
      {result && (
        <p role="status" className="place-action-result">
          <Check size={16} /> {result.message}
        </p>
      )}
    </section>
  );
}
