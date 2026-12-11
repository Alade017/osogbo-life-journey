import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bell, MapPin, Settings, Wallet } from "lucide-react";
import { openNotificationsPopup } from "@/components/game/notifications-popup-store";
import { formatNaira, q } from "@/lib/game";

// The home dashboard status bar, shown over every venue scene: place, wallet, notifications, settings.
export function VenueStatusBar({ name }: { name: string }) {
  const { data: wallet } = useQuery(q.wallet());
  const balance = formatNaira(wallet?.balance ?? 0);

  return (
    <div className="home-dashboard venue-status-bar">
      <header className="hd-status" aria-label="Venue status">
        <div className="hd-area">
          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hd-area-copy">
            <h2 className="truncate font-bold">{name}</h2>
          </span>
        </div>
        <div className="hd-status-actions">
          <Link to="/wallet" className="hd-balance" aria-label={`Wallet ${balance}`}>
            <Wallet size={24} aria-hidden="true" />
            <span>{balance}</span>
          </Link>
          <button
            type="button"
            className="hd-icon-button"
            aria-label="Notifications"
            title="Notifications"
            onClick={(event) => openNotificationsPopup(event.currentTarget)}
          >
            <Bell className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
          <Link
            to="/settings"
            className="hd-icon-button hd-settings"
            aria-label="Settings"
            title="Settings"
          >
            <Settings className="h-4.5 w-4.5" aria-hidden="true" />
          </Link>
        </div>
      </header>
    </div>
  );
}
