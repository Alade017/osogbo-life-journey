import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { q, rpc, useGameAction } from "@/lib/game";
import {
  closeNotificationsPopup,
  useNotificationsPopup,
  type NotificationsAnchor,
} from "@/components/game/notifications-popup-store";
import "@/components/game/notifications-popup.css";

/** The popup is 30% of the screen width and 50% of its height, and opens beside the bell that opened it. */
function popupBox(
  anchor: NotificationsAnchor | null,
  viewportWidth: number,
  viewportHeight: number,
): CSSProperties {
  const margin = 12;
  const width = Math.min(Math.max(viewportWidth * 0.3, 260), viewportWidth - margin * 2);
  const height = viewportHeight * 0.5;
  if (!anchor) {
    return { left: (viewportWidth - width) / 2, top: margin, width, height };
  }
  const centre = anchor.left + anchor.width / 2;
  const left = Math.min(Math.max(centre - width / 2, margin), viewportWidth - width - margin);
  const gap = 10;
  // Open below the bell when it sits in the top half of the screen, otherwise above it,
  // so the bell (turned into the cancel button) is never covered by the popup.
  if (anchor.top + anchor.height / 2 < viewportHeight / 2) {
    const top = Math.min(anchor.top + anchor.height + gap, viewportHeight - height - margin);
    return { left, top, width, height };
  }
  return { left, bottom: viewportHeight - anchor.top + gap, width, height };
}

function useViewportSize() {
  const [size, setSize] = useState(() => ({
    width: typeof window === "undefined" ? 1280 : window.innerWidth,
    height: typeof window === "undefined" ? 720 : window.innerHeight,
  }));
  useEffect(() => {
    const update = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return size;
}

/**
 * Notifications popup for every bell in the game. It floats over the screen, outside the phone,
 * and closes from its cancel button, a tap on the empty space around it, or Escape.
 */
export function NotificationsPopup() {
  const { open, anchor } = useNotificationsPopup();
  const { data: notifications } = useQuery(q.notifications());
  const markRead = useGameAction(rpc.markRead);
  const viewport = useViewportSize();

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
      <section
        className="notif-popup"
        role="dialog"
        aria-label="Notifications"
        style={popupBox(anchor, viewport.width, viewport.height)}
      >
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
