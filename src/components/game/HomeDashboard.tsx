import { useState, type ReactNode } from "react";
import { Bell, Wallet, Plus } from "lucide-react";
import { formatNaira, formatNairaShort } from "@/lib/game";
import {
  openNotificationsPopup,
  useNotificationsPopup,
} from "@/components/game/notifications-popup-store";
import type { PlayerState } from "@/lib/player-state";
import { AddMoneySheet } from "@/components/game/AddMoneySheet";
import "@/components/game/home-dashboard-view.css";

export function HomeDashboard({
  player,
  location,
  unread,
  showNotifications = true,
  topLead,
  children,
}: {
  player: PlayerState;
  location: string;
  unread: number;
  showNotifications?: boolean;
  topLead?: ReactNode;
  children: ReactNode;
}) {
  const [addMoneyOpen, setAddMoneyOpen] = useState(false);
  const notificationsPopup = useNotificationsPopup();
  return (
    <section className="home-dashboard" aria-label="Player dashboard">
      <div className="hd-stage">
        <header className="hd-status" aria-label="Player status">
          <div className="hd-lead">{topLead}</div>
          <div className="hd-status-actions">
            {showNotifications && (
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
            )}
            <div className="hd-balance">
              <Wallet size={24} aria-hidden="true" />
              <span>{formatNairaShort(player.cash)}</span>
              <button
                type="button"
                className="hd-balance-add"
                aria-label="Add money"
                onClick={() => setAddMoneyOpen(true)}
              >
                <Plus size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>
        <div className="hd-world">{children}</div>
      </div>
      {addMoneyOpen && (
        <AddMoneySheet balance={player.cash} onClose={() => setAddMoneyOpen(false)} />
      )}
    </section>
  );
}
