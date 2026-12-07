import { useEffect, useRef, useState } from "react";
import { Lightbulb } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useDistrictPower } from "@/hooks/use-district-power";
import "@/components/game/power-outage-popup.css";

type Notice = "out" | "back";
type Queued = { notice: Notice; district: string; endsAt: string | null };

const SEEN_PREFIX = "osogbo:power-outage-entry:";

function alreadyAnnouncedThisEntry(district: string): boolean {
  try {
    return window.sessionStorage.getItem(SEEN_PREFIX + district) === "1";
  } catch {
    return false;
  }
}

function markAnnouncedThisEntry(district: string) {
  try {
    window.sessionStorage.setItem(SEEN_PREFIX + district, "1");
  } catch {
    // Blocked storage only means the notice can repeat on the next entry.
  }
}

function copyFor(item: Queued) {
  return item.notice === "out"
    ? {
        kicker: "Power cut",
        title: `${item.district} is in the dark`,
        body: `Electric appliances in your home (stove, computer, television) are off until ${item.endsAt}.`,
      }
    : {
        kicker: "Power restored",
        title: "Power is back",
        body: `${item.district} has power again. Your appliances work as normal.`,
      };
}

/** Announces a power cut in the player's district when it starts or ends, and one already running when the player enters. */
export function PowerOutagePopup() {
  const power = useDistrictPower();
  const [queue, setQueue] = useState<Queued[]>([]);
  const last = useRef<boolean | null>(null);
  const { ready, outage, districtName, endsAt } = power;
  useEffect(() => {
    if (!ready || !districtName) return;
    if (last.current === null) {
      if (outage && !alreadyAnnouncedThisEntry(districtName)) {
        markAnnouncedThisEntry(districtName);
        setQueue((items) => [...items, { notice: "out", district: districtName, endsAt }]);
      }
    } else if (outage !== last.current) {
      setQueue((items) => [
        ...items,
        { notice: outage ? "out" : "back", district: districtName, endsAt },
      ]);
    }
    last.current = outage;
  }, [ready, outage, districtName, endsAt]);
  const next = queue[0];
  const dismiss = () => setQueue((items) => items.slice(1));
  const copy = next ? copyFor(next) : null;
  return (
    <Dialog open={!!next} onOpenChange={(open) => !open && dismiss()}>
      <DialogContent className="power-notice-dialog">
        {next && copy && (
          <div className="power-notice" data-notice={next.notice}>
            <div className="power-notice-band" aria-hidden="true" />
            <div className="power-notice-body">
              <span className="power-notice-icon" aria-hidden="true">
                <Lightbulb size={26} />
              </span>
              <p className="power-notice-kicker">{copy.kicker}</p>
              <DialogTitle className="power-notice-title">{copy.title}</DialogTitle>
              <DialogDescription className="power-notice-text">{copy.body}</DialogDescription>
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
