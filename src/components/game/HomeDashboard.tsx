import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, MapPin, Wallet } from "lucide-react";
import { formatNaira } from "@/lib/game";
import { LiveOsogboWeather } from "@/components/game/LiveOsogboWeather";
import {
  openNotificationsPopup,
  useNotificationsPopup,
} from "@/components/game/notifications-popup-store";
import type { PlayerState } from "@/lib/player-state";
import "@/components/game/home-dashboard-view.css";

export function HomeDashboard({
  player,
  location,
  unread,
  children,
}: {
  player: PlayerState;
  location: string;
  unread: number;
  children: ReactNode;
}) {
  const notificationsPopup = useNotificationsPopup();
  return (
    <section className="home-dashboard" aria-label="Player dashboard">
      <div className="hd-stage">
        <header className="hd-status" aria-label="Player status">
          <div className="hd-area">
            <span className="hd-area-pin" aria-hidden="true">
              <MapPin className="h-4 w-4 shrink-0" />
            </span>
            <span className="hd-area-copy">
              <strong className="truncate">{location}</strong>
              <small>Level {player.level}</small>
              <span className="hd-area-weather">
                <LiveOsogboWeather compact />
              </span>
            </span>
          </div>

          <div className="hd-status-actions">
            <button
              type="button"
              className="hd-icon-button"
              aria-label={`Notifications, ${unread} unread`}
              title="Notifications"
              style={notificationsPopup.open ? { visibility: "hidden" } : undefined}
              onClick={(event) => openNotificationsPopup(event.currentTarget)}
            >
              <Bell className="h-4.5 w-4.5" aria-hidden="true" />
              {unread > 0 && (
                <span className="hd-notification-dot">{unread > 9 ? "9+" : unread}</span>
              )}
            </button>
            <Link
              to="/wallet"
              className="hd-balance"
              aria-label={`Wallet ${formatNaira(player.cash)}`}
            >
              <Wallet size={24} aria-hidden="true" />
              <span>{formatNaira(player.cash)}</span>
            </Link>
          </div>
        </header>
        <div className="hd-world">{children}</div>
      </div>
    </section>
  );
}
