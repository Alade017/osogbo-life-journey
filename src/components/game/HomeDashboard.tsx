import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, MapPin, Settings, Wallet } from "lucide-react";
import { formatNaira } from "@/lib/game";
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
  neighborhood = false,
}: {
  neighborhood?: boolean;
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
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hd-area-copy">
              <strong className="truncate">{location}</strong>
              <small>Level {player.level}</small>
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
            {neighborhood && (
              <Link to="/settings" className="hd-icon-button hd-settings" aria-label="Settings" title="Settings">
                <Settings size={18} aria-hidden="true" />
              </Link>
            )}
          </div>
        </header>
        <div className="hd-world">{children}</div>
      </div>
    </section>
  );
}
