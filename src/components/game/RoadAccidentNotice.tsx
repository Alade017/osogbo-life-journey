import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { roadAccidentNotice, roadAccidentQuery } from "@/lib/road-accident";

/** Shows the player's own road accident while it is happening and for a short time after. */
export function RoadAccidentNotice({ characterId }: { characterId: string | undefined }) {
  const { data: status } = useQuery(roadAccidentQuery(characterId));
  const [now, setNow] = useState(() => Date.now());

  // Re-check the phase once a second while an accident is on screen, so the notice changes on time.
  const active = !!status;
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [active]);

  const notice = roadAccidentNotice(status, now);
  if (!notice) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-lg border border-edge bg-card p-3 text-sm text-foreground shadow-sm"
    >
      <p className="font-semibold">{notice.title}</p>
      <p className="text-muted-foreground">{notice.detail}</p>
    </div>
  );
}
