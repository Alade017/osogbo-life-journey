import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { q } from "@/lib/game";
import "@/components/game/notification-banner.css";

const SHOW_MS = 6000;

const KIND_ICONS: Record<string, string> = {
  work_reminder: "💼",
  fridge_reminder: "🧊",
};

function iconFor(kind: string) {
  return KIND_ICONS[kind] ?? "🔔";
}

/**
 * Drops a card at the top of the screen when a new notification arrives, then clears it after a few seconds.
 * Notifications already present when the game loads are treated as seen, so they do not pop up.
 */
export function NotificationBanner() {
  const { data } = useQuery(q.notifications());
  type Note = NonNullable<typeof data>[number];
  const seen = useRef<Set<string> | null>(null);
  const [current, setCurrent] = useState<Note | null>(null);

  useEffect(() => {
    if (!data) return;
    if (seen.current === null) {
      seen.current = new Set(data.map((note) => note.id));
      return;
    }
    const fresh = data.filter((note) => !seen.current?.has(note.id) && !note.read_at);
    if (fresh.length === 0) return;
    fresh.forEach((note) => seen.current?.add(note.id));
    // The query lists the newest first.
    setCurrent(fresh[0] ?? null);
  }, [data]);

  useEffect(() => {
    if (!current) return;
    const timer = window.setTimeout(() => setCurrent(null), SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [current]);

  if (!current) return null;
  return (
    <div className="notif-banner" role="status" aria-live="polite" key={current.id}>
      <span className="notif-banner-icon" aria-hidden="true">
        {iconFor(current.kind)}
      </span>
      <div className="notif-banner-copy">
        <strong>{current.title || current.kind.replace(/_/g, " ")}</strong>
        {current.body && <p>{current.body}</p>}
      </div>
      <button
        type="button"
        className="notif-banner-close"
        aria-label="Dismiss notification"
        onClick={() => setCurrent(null)}
      >
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
