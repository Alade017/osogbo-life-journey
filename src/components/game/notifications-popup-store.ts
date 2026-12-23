import { useSyncExternalStore } from "react";

/** Where the bell that opened the popup sits, so its cancel button can take the bell's place. */
export type NotificationsAnchor = { left: number; top: number; width: number; height: number };

type PopupState = { open: boolean; anchor: NotificationsAnchor | null };

let state: PopupState = { open: false, anchor: null };
const listeners = new Set<() => void>();

function setState(next: PopupState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function anchorFrom(element: HTMLElement | null | undefined): NotificationsAnchor | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

/** Any bell in the game opens the same popup over the screen. */
export function openNotificationsPopup(bell?: HTMLElement | null) {
  setState({ open: true, anchor: anchorFrom(bell) });
}

export function closeNotificationsPopup() {
  if (state.open) setState({ open: false, anchor: null });
}

export function useNotificationsPopup(): PopupState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state,
  );
}

/** Opens the popup from the home screen bell, wherever the bell was pressed. */
export function openHomeNotificationsPopup() {
  const bell = document.querySelector<HTMLElement>("[data-home-notifications]");
  openNotificationsPopup(bell);
}
