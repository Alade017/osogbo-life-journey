import { useEffect, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { q, rpc, useGameAction } from "@/lib/game";
import {
  closeNotificationsPopup,
  useNotificationsPopup,
} from "@/components/game/notifications-popup-store";
import "@/components/game/notifications-popup.css";

/**
 * Notifications popup for every bell in the game. It floats over the screen, outside the phone,
 * and closes from its cancel button, a tap on the empty space around it, or Escape.
 */
export function NotificationsPopup() {
  const { open, anchor } = useNotificationsPopup();
  const { data: notifications } = useQuery(q.notifications());
  const markRead = useGameAction(rpc.markRead);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeNotificationsPopup();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  const unread = notifications?.filter((n) => !n.read_at).length ?? 0;
  // The cancel button sits exactly where the bell was, so the bell appears to turn into it.
  const cancelStyle: CSSProperties | undefined = anchor
    ? {
        left: anchor.left,
        top: anchor.top,
        width: anchor.width,
        height: anchor.height,
        right: "auto",
      }
    : undefined;

  return createPortal(
    <>
      <button
        type="button"
        className="notif-backdrop"
        aria-label="Dismiss notifications"
        onClick={closeNotificationsPopup}
      />
      <section className="notif-popup" role="dialog" aria-label="Notifications">
        <header className="notif-head">
          <div>
            <h2>Notifications</h2>
            <p>{unread ? `${unread} unread` : "All caught up"}</p>
          </div>
        </header>
        <button
          type="button"
          className="notif-readall"
          disabled={unread === 0 || markRead.isPending}
          onClick={() => markRead.mutate()}
        >
          Mark all as read
        </button>
        {notifications && notifications.length > 0 ? (
          <ul className="notif-list">
            {notifications.map((n) => (
              <li key={n.id} className="notif-item" data-unread={!n.read_at || undefined}>
                <strong>{n.title || n.kind.replace(/_/g, " ")}</strong>
                <p>{n.body ?? "Notification update from Osogbo."}</p>
                <time dateTime={n.created_at}>
                  {new Date(n.created_at).toLocaleString("en-NG", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="notif-empty">No notifications yet.</p>
        )}
      </section>
      <button
        type="button"
        className="notif-cancel"
        aria-label="Close notifications"
        style={cancelStyle}
        onClick={closeNotificationsPopup}
      >
        <X size={18} aria-hidden="true" />
      </button>
    </>,
    document.body,
  );
}
