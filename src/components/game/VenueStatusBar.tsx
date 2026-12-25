import { useQuery } from "@tanstack/react-query";
import { Bell, Plus, Wallet } from "lucide-react";
import { formatNairaShort, q } from "@/lib/game";
import { VenueTopLead } from "@/components/game/WorldEnvironment";
import {
  openNotificationsPopup,
  useNotificationsPopup,
} from "@/components/game/notifications-popup-store";
import { useGameHud } from "@/hooks/use-game-hud";

// Top bar shown over destination scenes: the same controls as the home screen.
export function VenueStatusBar() {
  const { data: wallet } = useQuery(q.wallet());
  const { data: notes } = useQuery(q.notifications());
  const notificationsPopup = useNotificationsPopup();
  const { onPhoneNavigation } = useGameHud();
  const balance = formatNairaShort(wallet?.balance ?? 0);
  const unread = notes?.filter((note) => !note.read_at).length ?? 0;

  return (
    <div className="home-dashboard venue-status-bar">
      <header className="hd-status" aria-label="Venue status">
        <div className="hd-lead">
          <VenueTopLead />
        </div>
        <div className="hd-status-actions">
          <button
            type="button"
            className="hd-icon-button"
            aria-label={`Notifications, ${unread} unread`}
            title="Notifications"
            style={notificationsPopup.open ? { visibility: "hidden" } : undefined}
            data-home-notifications=""
            onClick={(event) => openNotificationsPopup(event.currentTarget)}
          >
            <Bell className="h-4.5 w-4.5" aria-hidden="true" />
            {unread > 0 && (
              <span className="hd-notification-dot">{unread > 9 ? "9+" : unread}</span>
            )}
          </button>
          <div className="hd-balance">
            <Wallet size={24} aria-hidden="true" />
            <span>{balance}</span>
            <button
              type="button"
              className="hd-balance-add"
              aria-label="Add money"
              onClick={() => onPhoneNavigation({ app: "Wallet" })}
            >
              <Plus size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>
    </div>
  );
}
