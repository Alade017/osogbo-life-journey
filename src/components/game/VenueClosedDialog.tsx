import { useState } from "react";
import { Clock, MapPin } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { venueTradingWindow } from "@/game/venue-trading-hours";

function clock(hour: number) {
  const h = ((hour + 11) % 12) + 1;
  return `${h}:00 ${hour < 12 ? "AM" : "PM"}`;
}

function clockTime(hour: number, minute: number) {
  const h = ((hour + 11) % 12) + 1;
  return `${h}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

/** Minutes until the venue next opens, counting across midnight. */
function minutesUntilOpen(hour: number, minute: number, openHour: number) {
  const now = hour * 60 + minute;
  const open = openHour * 60;
  return now < open ? open - now : 24 * 60 - now + open;
}

/** Shown over a closed venue. The scene behind it stays in view but cannot be entered. */
export function VenueClosedDialog({
  slug,
  name,
  hour,
  minute,
}: {
  slug: string;
  name: string;
  hour: number;
  minute: number;
}) {
  const [open, setOpen] = useState(true);
  const window = venueTradingWindow(slug);
  const wait = minutesUntilOpen(hour, minute, window.openHour);
  const waitLabel = `${Math.floor(wait / 60)} h ${String(wait % 60).padStart(2, "0")} min`;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-sm overflow-hidden p-0">
        <div className="bg-primary px-6 pb-5 pt-6 text-primary-foreground">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary-foreground/15 px-3 py-1 text-xs font-semibold">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            Now {clockTime(hour, minute)}
          </div>
          <DialogHeader className="space-y-1 text-left">
            <DialogTitle className="text-xl">{name} is closed</DialogTitle>
            <DialogDescription className="text-primary-foreground/85">
              You can look around from outside, but you cannot go in until it opens.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="grid gap-4 px-6 pb-6">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Opens</p>
              <p className="text-lg font-bold">{clock(window.openHour)}</p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">Closes</p>
              <p className="text-lg font-bold">{clock(window.closeHour)}</p>
            </div>
          </div>

          <div className="rounded-lg bg-muted/60 p-3 text-sm">
            <p className="font-semibold">Opens in {waitLabel}</p>
            <p className="mt-1 flex items-start gap-2 text-muted-foreground">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              Come back at {clock(window.openHour)} to shop, eat or be seen by staff.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setOpen(false)}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border px-4 text-sm font-semibold"
          >
            Look around
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
