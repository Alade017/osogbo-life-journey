import { useEffect, useRef, useState } from "react";
import { Lightbulb } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useWorldClock } from "@/hooks/use-world-clock";
import { isPowerOutageAt } from "@/lib/world-simulation";
import "@/components/game/power-outage-popup.css";

type Notice = "out" | "back";

const SEEN_KEY = "osogbo:power-outage-entry";

function alreadyAnnouncedThisEntry(): boolean {
  try {
    return window.sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markAnnouncedThisEntry() {
  try {
    window.sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    // Blocked storage only means the notice can repeat on the next entry.
  }
}

const COPY: Record<Notice, { kicker: string; title: string; body: string }> = {
  out: {
    kicker: "Power cut",
    title: "The lights are out",
    body: "A short outage is affecting household lighting and powered appliances until 8 PM.",
  },
  back: {
    kicker: "Power restored",
    title: "Power is back",
    body: "Your home lighting and appliances are working again.",
  },
};

/** Announces a home power outage when it starts or ends, and one already running when the player enters. */
export function PowerOutagePopup() {
  const world = useWorldClock();
  const [queue, setQueue] = useState<Notice[]>([]);
  const last = useRef<boolean | null>(null);
  useEffect(() => {
    if (!world.data) return;
    const outage = isPowerOutageAt(world.data);
    if (last.current === null) {
      if (outage && !alreadyAnnouncedThisEntry()) {
        markAnnouncedThisEntry();
        setQueue((items) => [...items, "out"]);
      }
    } else if (outage !== last.current) {
      setQueue((items) => [...items, outage ? "out" : "back"]);
    }
    last.current = outage;
  }, [world.data]);
  const current = queue[0];
  const dismiss = () => setQueue((items) => items.slice(1));
  return (
    <Dialog open={!!current} onOpenChange={(open) => !open && dismiss()}>
      <DialogContent className="power-notice-dialog">
        {current && (
          <div className="power-notice" data-notice={current}>
            <div className="power-notice-band" aria-hidden="true" />
            <div className="power-notice-body">
              <span className="power-notice-icon" aria-hidden="true">
                <Lightbulb size={26} />
              </span>
              <p className="power-notice-kicker">{COPY[current].kicker}</p>
              <DialogTitle className="power-notice-title">{COPY[current].title}</DialogTitle>
              <DialogDescription className="power-notice-text">
                {COPY[current].body}
              </DialogDescription>
              <button type="button" className="power-notice-button" onClick={dismiss}>
                Okay
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
