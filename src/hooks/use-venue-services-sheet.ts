import { useEffect, useRef, useState } from "react";

/**
 * Opens a venue's services sheet once per visit, when the player enters the venue. Leaving the
 * venue resets it, so the next visit opens the sheet again. Cancelling does not reopen it.
 */
export function useVenueServicesSheet({
  isHere,
  locationId,
  hasServices,
}: {
  isHere: boolean;
  locationId: string | undefined;
  hasServices: boolean;
}) {
  const [open, setOpen] = useState(false);
  const shownFor = useRef<string | null>(null);

  useEffect(() => {
    if (!isHere) {
      shownFor.current = null;
      return;
    }
    if (!locationId || !hasServices || shownFor.current === locationId) return;
    shownFor.current = locationId;
    setOpen(true);
  }, [isHere, locationId, hasServices]);

  return [open, setOpen] as const;
}
