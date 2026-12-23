import { useSyncExternalStore } from "react";

/** One top-up sheet for the whole game, opened from the wallet or the home plus button. */
let open = false;
const listeners = new Set<() => void>();

function setOpen(next: boolean) {
  if (open === next) return;
  open = next;
  listeners.forEach((listener) => listener());
}

export function openTopUpSheet() {
  setOpen(true);
}

export function closeTopUpSheet() {
  setOpen(false);
}

export function useTopUpSheetOpen(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => open,
    () => open,
  );
}
